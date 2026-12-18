"use client";

import { useEffect, useRef, useState } from "react";
import { ThemeEditor, ThemeList } from "./ThemeViews";
import { coverPreviews, themeKey, type Theme, type ThemeDraft } from "@/lib/themes";
import type { AdminArtworkRecord } from "@/types/database";

type Cover = { source: string | File; url: string };
type Props = {
  themes: Theme[];
  artworks: AdminArtworkRecord[];
  onRefresh: () => Promise<void>;
};

async function send(fields: Record<string,string>, covers: Cover[] = []) {
  const body = new FormData();
  for (const [key,value] of Object.entries(fields)) body.set(key,value);
  for (const cover of covers) body.append("cover",cover.source);
  const response = await fetch("/api/admin/themes",{method:"POST",body});
  if (!response.ok) throw new Error((await response.json()).error || "Không lưu được thay đổi.");
}

const button = "rounded-full bg-[#0d0c22] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50";
const field = "min-w-0 w-full rounded-xl border border-[#dddde5] bg-white p-2.5 text-sm";

export function ThemeResolution({art,themes,onResolved}:{
  art:AdminArtworkRecord;
  themes:Theme[];
  onResolved:()=>Promise<void>;
}) {
  const suggestion = art.theme_suggestion ?? "";
  const [target,setTarget] = useState(themes.find(t=>t.active && themeKey(t.name)===themeKey(suggestion))?.id ?? "");
  const [name,setName] = useState(suggestion);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  async function resolve() {
    setBusy(true);
    setError("");
    try {
      await send({action:"resolve",id:art.id,expected:suggestion,name,target});
      await onResolved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không xử lý được đề xuất.");
    } finally { setBusy(false); }
  }
  return <div className="grid gap-3 rounded-xl bg-[#faf9fb] p-4 text-sm">
    <p className="break-words">Đề xuất của {art.author_name} · <strong>{suggestion}</strong></p>
    <select aria-label="Cách xử lý đề xuất" className={field} value={target} onChange={e=>setTarget(e.target.value)}>
      <option value="">Tạo chủ đề mới</option>
      {themes.filter(t=>t.active).map(t=><option key={t.id} value={t.id}>Gán vào {t.name}</option>)}
    </select>
    {!target && <input className={field} aria-label="Tên chủ đề chính thức" maxLength={80} value={name} onChange={e=>setName(e.target.value)}/>}
    {error && <p role="alert" className="text-rose-700">{error}</p>}
    <button type="button" className={button} disabled={busy || (!target && !name.trim())} onClick={resolve}>
      {target ? "Gán chủ đề có sẵn" : "Tạo và gán chủ đề"}
    </button>
    <small>Tác phẩm vẫn chờ duyệt sau khi gán chủ đề.</small>
  </div>;
}

export function AdminThemesPanel({themes,artworks,onRefresh}:Props) {
  const [pending,setPending] = useState(false);
  const [editor,setEditor] = useState<{id:string; draft:ThemeDraft; covers:Cover[]}|null>(null);
  const [source,setSource] = useState<Theme|null>(null);
  const [target,setTarget] = useState("");
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const urls = useRef(new Set<string>());
  useEffect(()=>{
    const created = urls.current;
    return ()=> created.forEach(url=>URL.revokeObjectURL(url));
  },[]);
  const requests = artworks.filter(a=>a.status==="PENDING" && a.theme_suggestion);
  const published = artworks.filter(a=>a.status==="PUBLISHED");
  const library = published.map(a=>({id:a.id,url:a.cover_image_url,title:a.title}));
  const images = new Map(library.map(a=>[a.id,a.url]));
  const rows = themes.map(t=>{
    const members = published.filter(a=>a.theme_ids.includes(t.id));
    const auto = members.sort((a,b)=>Number(a.media_type==="VIDEO")-Number(b.media_type==="VIDEO")).map(a=>a.cover_image_url);
    return {...t,count:members.length, previews:coverPreviews(t.covers,images,auto)};
  });
  function reset() {
    urls.current.forEach(url=>URL.revokeObjectURL(url));
    urls.current.clear();
    setEditor(null);setSource(null);setTarget("");setError("");
  }
  function edit(t?:Theme) {
    reset();
    const covers = (t?.covers ?? []).flatMap(source=>{
      const url = images.get(source) ?? (/^https?:/.test(source) ? source : null);
      return url ? [{source,url}] : [];
    });
    setEditor({id:t?.id ?? "",draft:t ?? {name:"",description:"",active:true,sort_order:Math.max(0,...themes.map(t=>t.sort_order))+10},covers});
  }
  async function save(fields:Record<string,string>,covers?:Cover[]) {
    setBusy(true);setError("");
    try {
      await send(fields,covers);
      reset();
      await onRefresh();
    } catch(err) { setError(err instanceof Error ? err.message : "Không lưu được chủ đề."); }
    finally { setBusy(false); }
  }
  return <section className="space-y-5">
    <div className="flex flex-wrap gap-2">
      {["Danh sách chủ đề", "Chờ xét duyệt ("+requests.length+")"].map((label,index)=>
        <button type="button" key={index} disabled={busy} aria-pressed={pending===!!index}
          className={pending===!!index ? button : "rounded-full bg-[#f3f3f6] px-4 py-2 text-sm"}
          onClick={()=>{reset();setPending(!!index)}}>{label}</button>)}
    </div>
    {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    {pending ? <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {!requests.length && <p className="text-sm text-[#524b63]">Không có đề xuất chờ duyệt.</p>}
      {requests.map(art=><article key={art.id} className="min-w-0 space-y-2">
        <h3 className="font-semibold">{art.title}</h3>
        <ThemeResolution art={art} themes={themes} onResolved={onRefresh}/>
      </article>)}
    </div> : editor ? <ThemeEditor
      editing={!!editor.id} busy={busy} draft={editor.draft} library={library}
      images={editor.covers.map(c=>c.url)} onChange={draft=>setEditor({...editor,draft})}
      onRemove={i=>setEditor({...editor,covers:editor.covers.filter((_,j)=>i!==j)})}
      onPick={id=>{
        const url=images.get(id);
        if(url && editor.covers.length<3 && !editor.covers.some(c=>c.source===id))
          setEditor({...editor,covers:[...editor.covers,{source:id,url}]});
      }}
      onUpload={files=>{
        const additions = files.slice(0,3-editor.covers.length).map(source=>{
          const url=URL.createObjectURL(source);urls.current.add(url);return {source,url};
        });
        setEditor({...editor,covers:[...editor.covers,...additions]});
      }}
      onCancel={reset} onSave={()=>save({action:"save",id:editor.id,name:editor.draft.name,
        active:String(editor.draft.active),description:editor.draft.description,sort_order:String(editor.draft.sort_order)},editor.covers)}
    /> : source ? <div className="max-w-lg space-y-4 rounded-2xl border border-[#dddde5] p-5">
      <h3 className="font-bold">Gộp “{source.name}” vào chủ đề khác</h3>
      <p className="text-sm">Tất cả tác phẩm sẽ chuyển sang chủ đề đích. Chủ đề nguồn và ảnh đại diện riêng sẽ bị xóa. Không thể hoàn tác.</p>
      <select aria-label="Chủ đề đích" className={field} value={target} onChange={e=>setTarget(e.target.value)}>
        <option value="">Chọn chủ đề đích</option>
        {themes.filter(t=>t.active && t.id!==source.id).map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
      </select>
      <button type="button" disabled={busy} onClick={reset} className="mr-4">Hủy</button>
      <button type="button" disabled={busy || !target} className={button} onClick={()=>save({action:"merge",id:source.id,target})}>Xác nhận gộp</button>
    </div> : <ThemeList themes={rows} busy={busy} onEdit={edit} onNew={()=>edit()} onMerge={setSource}
      onToggle={t=>save({action:"toggle",id:t.id,active:String(!t.active)})}/>}
  </section>;
}
