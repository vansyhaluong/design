import type { SearchFilters } from "./artwork-search";

// Each interpolated fragment is static SQL or a numbered parameter, never user text.
export function searchQuery(filters: SearchFilters, chipIds?: string[]) {
  const values: (string | number | string[])[] = [];
  const param = (value: string | number | string[]) => "$" + values.push(value);
  const where = ["a.status='PUBLISHED'"];
  const visible = "e.is_published and e.starts_at <= now()";
  if (filters.eventId) {
    where.push("a.event_id = " + param(filters.eventId), visible);
  } else {
    where.push(`(a.event_id is null or (${visible} and
       coalesce(e.homepage_artworks,e.ends_at > now())))`);
  }
  if (filters.departmentId) where.push("a.department_id = " + param(filters.departmentId));
  if (filters.themeId) {
    const id = param(filters.themeId);
    where.push(`a.theme_ids @> array[${id}::uuid] and exists
      (select from public.exhibition_themes where active and id=${id})`);
  }
  if (filters.year) {
    const y = param(+filters.year);
    where.push(`a.created_at >= make_timestamptz(${y}::int,1,1,0,0,0,'UTC')
      and a.created_at < make_timestamptz(${y}::int+1,1,1,0,0,0,'UTC')`);
  }
  const collection =
    "exists(select from public.artwork_images im where im.artwork_id=a.id offset 1 limit 1)";
  switch (filters.type) {
    case "APP":
    case "WEBSITE":
      where.push("a.project->>'kind'=" + param(filters.type));
      break;
    case "VIDEO":
      where.push("a.media_type='VIDEO' and a.project is null");
      break;
    case "IMAGE":
    case "COLLECTION":
      where.push(
        "a.media_type='IMAGE' and a.project is null",
        filters.type === "IMAGE" ? "not " + collection : collection,
      );
  }

  if (filters.gallery && filters.type === "COLLECTION") {
    where.push(
      "(a.slug like 'kt-demo-%' or (a.slug not like 'mau-bst-%' and a.title not like '[Mẫu]%'))",
    );
  }
  if (filters.author || filters.location) where.push("a.id = any(" + param(chipIds ?? []) + "::uuid[])");

  let score = "0";
  const doc =
    "tdc_search.document(a.title,a.author_name,a.project,a.concept_description,a.exhibit_code,a.exhibit_location_note)";
  if (filters.q) {
    const q = param(filters.q);
    const phrase = "'%' || " + q + "::text || '%'";
    const match = [...new Set(filters.q.split(" "))]
      .map((term) => doc + " like " + param("%" + term + "%"))
      .join(" and ");
    const department = `a.department_id = any(array(select id from public.departments where tdc_search.fold(name) like ${phrase}))`;
    const theme = `a.theme_ids && array(select id from public.exhibition_themes where active and tdc_search.fold(name) like ${phrase})`;
    const fuzzy =
      filters.q.length >= 4
        ? `or (${doc} operator(extensions.%>) ${q} and
      extensions.word_similarity(${q},tdc_search.fold(a.title || ' ' || a.author_name)) >= 0.55)`
        : "";
    const galleryFields = filters.gallery
      ? `
      a.event_id = any(array(select id from public.events where tdc_search.fold(name) like ${phrase}))
      or a.course_id = any(array(select id from public.courses where tdc_search.fold(name) like ${phrase}))
      or lower(a.project->>'kind') like ${phrase}
      or (a.project->>'kind' = 'APP' and 'ung dung' like ${phrase})
      ${
        filters.type === "COLLECTION"
          ? `or a.id in (select artwork_id from public.artwork_images
        where tdc_search.fold(title) like ${phrase})`
          : ""
      }`
      : "";
    const extra = galleryFields ? `or ${galleryFields}` : "";
    where.push(`((${match}) or ${department} or ${theme} ${extra} ${fuzzy})`);
    score = `case when tdc_search.fold(a.title)=${q} then 100
       when tdc_search.fold(a.title) like ${phrase} then 90
       when tdc_search.fold(a.author_name) like ${phrase} then 80
       when ${theme} then 70 when ${department} then 60
       ${filters.gallery ? `when ${doc} like ${phrase} ${extra} then 50 when ${match} then 40` : `when ${match} then 50`}
       else 10 end`;
  }
  const base = `
    with candidates as (
      select a.id, a.created_at, ${score} as score
      from public.artworks a left join public.events e on e.id=a.event_id
      where ${where.join(" and ")}
    )`;
  const candidates =
    base +
    `, found as (
      -- Prefer phrase matches. Only broaden to scattered words or typos if necessary.
      select * from candidates where score >= (
        select case ${filters.gallery ? "" : "when max(score) >= 80 then 80"}
          when max(score) >= 50 then 50 when max(score) >= 40 then 40 else 0 end from candidates
      )
    )`;
  if (filters.gallery) {
    // The default SSR page gets its total from the overview. Count other
    // scopes once, before applying the cursor, and reuse that total on append.
    const filtered = filters.q || filters.type || filters.eventId || filters.departmentId ||
      filters.themeId || filters.year || filters.author || filters.location;
    const { cursor, q } = filters;
    const source = q ? "found" : "candidates";

    let seek = "";
    if (cursor) {
      const time = param(cursor.stamp) + "::timestamptz";
      const id = param(cursor.id) + "::uuid";
      const older = `(created_at <= ${time} and (created_at < ${time} or id > ${id}))`;
      if (q) {
        const score = param(cursor.score);
        seek = `where score < ${score} or (score = ${score} and ${older})`;
      } else seek = "where " + older;
    }
    return {
      text:
        (q ? candidates : base) +
        ` select id, score, created_at,
         to_char(created_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as stamp,
         ${filtered && !cursor ? "(select count(*)::int from " + source + ")" : "null"} as total
         from ${source} ${seek} order by score desc,created_at desc,id limit ${param(filters.limit + 1)}`,
      values,
    };
  }
  const pages =
    candidates +
    `, page as (
      select * from found order by score desc,created_at desc,id limit ${param(filters.limit)} offset ${param(filters.offset)}
    )`;
  const text =
    pages +
    `
    select (select count(*)::int from found) as total, coalesce((
      select jsonb_agg(to_jsonb(item) order by p.score desc,p.created_at desc,p.id)
      from page p join public.artworks a on a.id=p.id
      left join public.events e on e.id=a.event_id
      left join public.departments d on d.id=a.department_id
      cross join lateral (
        select a.id,a.slug,a.title,a.author_name as "studentName",
          coalesce(a.concept_description,'') as description, a.department_id as "departmentId",d.name as "departmentName",
          array(select id from public.exhibition_themes where active and id=any(a.theme_ids)) as "themeIds",
          a.event_id as "eventId", e.name as "eventName", a.exhibit_location_note as "displayLocation",
          coalesce(a.vote_count,0) as "votesCount", coalesce(nullif(a.cover_thumb_url,''),a.cover_image_url) as "imageUrl",
          true as "isRealDbRecord", a.media_type as "mediaType",
          case when a.media_type='VIDEO' then 0 else greatest(1,
            (select count(*)::int from public.artwork_images i where i.artwork_id=a.id)) end as "imageCount",
          case when a.project is not null then jsonb_build_object(
            'kind',a.project->>'kind','url',a.project->>'url',
            'members',array(select jsonb_build_object('name',m->>'name') from
              jsonb_array_elements(case when jsonb_typeof(a.project->'members')='array'
                then a.project->'members' else '[]'::jsonb end) m limit 4)) end as project
      ) item
    ),'[]'::jsonb) as items`;
  return { text, values };
}
