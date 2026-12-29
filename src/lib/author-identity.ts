import type { AdminArtworkRecord } from "@/types/database";

export function normalizeStudentId(value: unknown) {
  return typeof value === "string" ? value.replace(/\s+/g, "").toUpperCase() : "";
}

export function studentIdError(id: string, required = true) {
  if (!id) return required ? "Vui lòng nhập mã số sinh viên" : null;
  return /^[A-Z0-9]+$/.test(id) ? null : "Mã số sinh viên chỉ gồm chữ cái A–Z và chữ số";
}

export function latestApprovedAuthor(works: AdminArtworkRecord[], userId: string) {
  let latest = -Infinity;
  let author: { author_name: string; student_id: string } | undefined;
  for (const work of works) {
    if (work.submitted_by !== userId || work.status !== "PUBLISHED") continue;
    const author_name = work.author_name.trim();
    const student_id = normalizeStudentId(work.student_id);
    if (!author_name || studentIdError(student_id)) continue;
    const approval = work.reviews?.find(review => !review.reason);
    const time = Date.parse(approval?.reviewed_at ?? work.reviewed_at ?? work.created_at);
    if (time > latest) {
      latest = time;
      author = { author_name, student_id };
    }
  }
  return author;
}

function normalizeName(name: string) {
  return name.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();
}

type Entry = { id: string; student_id: string | null; author_name: string };

// Never send the private lookup key to a public client. Rows arrive newest first.
export function publicAuthorGroups(rows: Entry[]) {
  const representatives = new Map<string,string>();
  const groups = new Map<string,string>();
  for (let i=rows.length-1;i>=0;i--) {
    const row=rows[i];
    const id=normalizeStudentId(row.student_id);
    const key=id ? "id:"+id : "name:"+normalizeName(row.author_name);
    const representative=representatives.get(key) ?? row.id;
    representatives.set(key,representative);
    groups.set(row.id,representative);
  }
  return groups;
}

export function conflictingAuthorNames(rows: Entry[], current: Omit<Entry,"id"> & {id?:string}) {
  const id=normalizeStudentId(current.student_id);
  const name=normalizeName(current.author_name);
  const conflicts=new Map<string,string>();
  if (id && name) {
    for (const row of rows) {
      if (row.id===current.id || normalizeStudentId(row.student_id)!==id) continue;
      const other=normalizeName(row.author_name);
      if (other && other!==name) conflicts.set(other,row.author_name.trim());
    }
  }
  return Array.from(conflicts.values());
}
