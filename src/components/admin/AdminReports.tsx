"use client";

import { useEffect, useState } from "react";
import { ReportSnapshotPanel } from "./ReportSnapshotPanel";
import type { SnapshotStatus } from "@/lib/reports/snapshot-types";
import { GalleryCombobox } from "@/components/shared/GalleryCombobox";
import type { ExhibitionEvent } from "@/types/database";
import { ReportsView } from "./ReportsView";
import { excelSheets, type ExcelSheet } from "@/lib/reports/sheets";

type Format = "xlsx" | "pdf";

export function AdminReports({events}:{events:ExhibitionEvent[]}) {
  const [now] = useState(Date.now);
  const [selected,setSelected] = useState("");
  const [compare,setCompare] = useState(false);
  const [sheet,setSheet] = useState<ExcelSheet>(excelSheets[0]);
  const [busy,setBusy] = useState<Format|null>(null);
  const [message,setMessage] = useState("");
  const sorted = [...events].sort((a,b)=>Date.parse(b.starts_at)-Date.parse(a.starts_at));
  const event = sorted.find(e=>e.id===selected) ?? sorted.find(e=>Date.parse(e.starts_at)<=now) ?? sorted.at(-1);
  if(!event) return <p className="text-sm text-[var(--subtle)]">Chưa có sự kiện để xuất báo cáo</p>;
  const previous=sorted.filter(e=>e.id!==event.id && Date.parse(e.ends_at)<=Math.min(now,Date.parse(event.starts_at)))
    .sort((a,b)=>Date.parse(b.ends_at)-Date.parse(a.ends_at)||a.id.localeCompare(b.id))[0];

  const download=async(format:Format,version?:number)=>{
    if(busy) return;
    setBusy(format);
    setMessage("");
    try {
      const params=new URLSearchParams({event:event.id,format});
      if(format==="xlsx") params.set("sheet",sheet.id);
      else if(version) params.set("version",String(version));
      else if(compare && previous) params.set("compare","1");
      const response=await fetch("/api/admin/reports?"+params,{cache:"no-store"});
      if(!response.ok || !response.headers.get("content-disposition")?.startsWith("attachment")) {
        setMessage(response.status===403?"Vui lòng đăng nhập lại bằng tài khoản quản trị.":"Không thể xuất báo cáo. Vui lòng thử lại.");
        return;
      }
      const url=URL.createObjectURL(await response.blob());
      const link=document.createElement("a");
      link.href=url;
      const suffix=format==="xlsx"?" - "+sheet.name:version?" - v"+version:"";
      link.download="Báo cáo - "+event.name.replace(/[^\p{L}\p{N} _-]/gu,"-")+suffix+"."+format;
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
      snapshot={<Snapshot key={event.id} event={event} busy={!!busy} onDownload={v=>download("pdf",v)}/>}
      sheet={sheet} onSheetChange={value=>{setSheet(value);setMessage("");}}
      compare={compare} onCompare={setCompare}/>
  </div>;
}

function Snapshot({event,busy,onDownload}:{event:ExhibitionEvent;busy:boolean;onDownload:(version:number)=>void}) {
  const [status,setStatus]=useState<SnapshotStatus|null>(null);
  const [retry,setRetry]=useState(0);
  const [failed,setFailed]=useState(false);
  const url="/api/admin/reports/snapshot?event="+encodeURIComponent(event.id);
  useEffect(()=>{
    const controller=new AbortController();
    fetch(url,{signal:controller.signal,cache:"no-store"}).then(async res=>{
      if(!res.ok) throw new Error();
      const data=await res.json();
      if(!controller.signal.aborted) setStatus(data);
    }).catch(()=>{if(!controller.signal.aborted) setFailed(true);});
    return ()=>controller.abort();
  },[url,retry]);
  if(failed) return <p role="alert">Không tải được trạng thái chốt số liệu.{" "}
    <button type="button" className="underline" onClick={()=>{setFailed(false);setRetry(n=>n+1);}}>Thử lại</button></p>;
  if(!status) return <p role="status" className="text-sm">Đang kiểm tra trạng thái chốt…</p>;
  return <ReportSnapshotPanel status={status} eventName={event.name} busy={busy} onDownload={onDownload}
    onConfirm={async reason=>{
      const res=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({action:status.active?"reopen":"finalize",version:status.version,reason,totals:status.totals})});
      const data=await res.json().catch(()=>null);
      if(!res.ok || !data) throw new Error(data?.error ?? "Không cập nhật được báo cáo. Vui lòng tải lại trang");
      setStatus(data);
      return true;
    }}/>;
}
