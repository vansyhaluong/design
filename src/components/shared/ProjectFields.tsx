"use client";

import { ArrowUpRight, Globe, Plus, Smartphone, X } from "lucide-react";
import { MAX_MEMBERS, PROJECT_LABELS, type Project, type ProjectMember } from "@/lib/project";
import type { AdminArtworkRecord } from "@/types/database";

const field = "h-10 min-w-0 w-full rounded-xl border border-[#e7e7e9] bg-[#faf9fb] px-3 text-[13px] font-normal text-[#0d0c22] outline-none focus:border-[#0d0c22] focus:bg-white";
const label = "text-[12.5px] font-semibold text-[#0d0c22]";
type Props = { value: Project; onChange: (value: Project) => void };

export function ProjectFields({value, onChange}: Props) {
  return <div className="min-w-0 space-y-3">
    <fieldset className="min-w-0">
      <legend className={label}>Loại dự án *</legend>
      <div className="mt-1.5 grid grid-cols-2 gap-2">
        {(["WEBSITE","APP"] as const).map(kind => {
          const Icon = kind === "WEBSITE" ? Globe : Smartphone;
          return <label key={kind} className={`flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border text-[13px] font-medium has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-[#ea4c89] ${kind === value.kind ? "border-[#ea4c89] bg-[#fdedf3]/55 text-[#0d0c22]" : "border-[#e7e7e9] text-[#524b63]"}`}>
            <input className="size-3.5 accent-[#be2860]" type="radio" name="project-kind"
              value={kind} checked={kind === value.kind} onChange={() => onChange({...value,kind})}/>
            <Icon size={15} aria-hidden/>{PROJECT_LABELS[kind]}
          </label>;
        })}
      </div>
    </fieldset>
    <label className={"block " + label}>Link sản phẩm <span className="font-normal text-[#6e6d7a]">(không bắt buộc)</span>
      <input className={"mt-1 block " + field} type="url" maxLength={2048} placeholder="https://"
        value={value.url ?? ""} onChange={e => onChange({...value,url:e.target.value})} />
    </label>
  </div>;
}

export function ProjectMembers({value,onChange}: Props) {
  const {members} = value;
  function set(next: ProjectMember[]) { onChange({...value,members:next}); }
  function edit(index: number, patch: Partial<ProjectMember>) {
    set(members.map((m,i)=>i === index ? {...m,...patch} : m));
  }
  return <fieldset className="min-w-0 space-y-2">
    <legend className={label}>Thành viên · {members.length+1}/{MAX_MEMBERS}</legend>
    <p className="text-xs text-[#6e6d7a]">Tối đa 5 người, gồm cả người đại diện.</p>
    {members.map((member,i) => <div key={i} className="grid min-w-0 grid-cols-[minmax(0,1fr)_36px] items-center gap-2 sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)_36px]">
      <input className={field} aria-label={"Họ tên thành viên " + (i+2)} required maxLength={120}
        placeholder={"Họ tên thành viên " + (i+2)} value={member.name} onChange={e=>edit(i,{name:e.target.value})}/>
      <input className={field} aria-label={"MSSV thành viên " + (i+2)} required maxLength={32}
        placeholder="MSSV" value={member.student_id} onChange={e=>edit(i,{student_id:e.target.value})}/>
      <button type="button" aria-label={"Xóa thành viên " + (i+2)}
        className="col-start-2 row-span-2 row-start-1 grid size-9 cursor-pointer place-items-center rounded-full text-[#6e6d7a] hover:bg-rose-50 hover:text-rose-700 sm:col-start-3 sm:row-span-1"
        onClick={()=>set(members.filter((_,idx)=>idx!==i))}><X size={16}/></button>
    </div>)}
    {members.length < MAX_MEMBERS-1 && <button type="button" className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[#e7e7e9] px-3 text-xs font-semibold text-[#524b63] hover:bg-[#f3f3f6]"
      onClick={()=>set([...members,{name:"",student_id:""}])}><Plus size={14}/>Thêm thành viên</button>}
  </fieldset>;
}

export function ProjectInfo({art}: {art:AdminArtworkRecord}) {
  const project = art.project;
  if (!project) return null;
  return <div className="min-w-0 space-y-2 text-[13px] wrap-anywhere text-[#524b63]">
    <strong className="text-[#0d0c22]">{PROJECT_LABELS[project.kind]} · {project.members.length+1} thành viên</strong>
    <p className="whitespace-pre-wrap">{art.concept_description}</p>
    {project.url && <a className="inline-flex max-w-full items-center gap-1 underline underline-offset-2"
      href={project.url} target="_blank" rel="noopener noreferrer">{project.url}<ArrowUpRight className="shrink-0" size={15}/></a>}
    <ul className="space-y-1">
      <li>{art.author_name} · {art.student_id} (đại diện)</li>
      {project.members.map(m=><li key={m.student_id}>{m.name} · {m.student_id}</li>)}
    </ul>
  </div>;
}
