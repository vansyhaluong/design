"use client";

import { useState } from "react";
import { GalleryCombobox } from "@/components/shared/GalleryCombobox";
import type { ExhibitionEvent } from "@/types/database";
import { ReportsView } from "./ReportsView";

type Format = "xlsx" | "pdf";

export function AdminReports({events}:{events:ExhibitionEvent[]}) {
  const [now] = useState(Date.now);
  const [selected,setSelected] = useState("");
  const [compare,setCompare] = useState(false);
  const [busy,setBusy] = useState<Format|null>(null);
  const [message,setMessage] = useState("");
  const sorted = [...events].sort((a,b)=>Date.parse(b.starts_at)-Date.parse(a.starts_at));
  const event = sorted.find(e=>e.id===selected) ?? sorted.find(e=>Date.parse(e.starts_at)<=now) ?? sorted.at(-1);
  if(!event) return <p className="text-sm text-[var(--subtle)]">Chưa có sự kiện để xuất báo cáo</p>;
  const previous=sorted.filter(e=>e.id!==event.id && Date.parse(e.ends_at)<=Math.min(now,Date.parse(event.starts_at)))
    .sort((a,b)=>Date.parse(b.ends_at)-Date.parse(a.ends_at)||a.id.localeCompare(b.id))[0];

  const download=async(format:Format)=>{
    if(busy) return;
    setBusy(format);
    setMessage("");
    try {
      const params=new URLSearchParams({event:event.id,format,compare:compare && previous?"1":"0"});
      const response=await fetch("/api/admin/reports?"+params,{cache:"no-store"});
      if(!response.ok || !response.headers.get("content-disposition")?.startsWith("attachment")) {
        setMessage(response.status===403?"Vui lòng đăng nhập lại bằng tài khoản quản trị.":"Không thể xuất báo cáo. Vui lòng thử lại.");
        return;
      }
      const url=URL.createObjectURL(await response.blob());
      const link=document.createElement("a");
      link.href=url;
      link.download="Báo cáo - "+event.name.replace(/[^\p{L}\p{N} _-]/gu,"-")+"."+format;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(()=>URL.revokeObjectURL(url),60000);
    } catch {
      setMessage("Không thể tải báo cáo. Vui lòng kiểm tra kết nối và thử lại.");
    } finally { setBusy(null); }
  };

  return <div className="space-y-4 text-[var(--title)]">
    <div inert={busy!==null}>
      <GalleryCombobox label="Sự kiện xuất báo cáo" className="w-full sm:w-80" variant="filter"
        options={sorted.map(e=>({value:e.id,label:e.name}))} value={event.id}
        onChange={id=>{setSelected(id);setCompare(false);setMessage("");}}/>
    </div>
    {message && <p role="alert" className="text-sm text-[var(--accent)]">{message}</p>}
    <ReportsView event={event} busy={busy} onDownload={download} previous={previous?.name??null}
      compare={compare} onCompare={setCompare}/>
  </div>;
}
