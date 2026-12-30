"use client";

import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { GalleryCombobox } from "@/components/shared/GalleryCombobox";
import type { Department } from "@/lib/departments";
import type { ExhibitionEvent } from "@/types/database";
import type { DashboardReport, Metric } from "@/lib/dashboard-types";
import { DashboardView } from "./DashboardView";

const periods = [
  {value: "all", label: "Tất cả thời gian"},
  {value: "1", label: "Hôm nay"},
  {value: "7", label: "7 ngày qua"},
  {value: "30", label: "30 ngày qua"},
  {value: "90", label: "90 ngày qua"},
  {value: "custom", label: "Tùy chỉnh"},
];

function dayBefore(today: string, days: number) {
  return new Date(Date.parse(today) - days * 86400000).toISOString().slice(0, 10);
}

function localDay() {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
}

export function AdminDashboard({ events, departments }: { events: ExhibitionEvent[]; departments: Department[] }) {
  const [refresh, setRefresh] = useState(0);
  const [today, setToday] = useState(localDay);
  const [event, setEvent] = useState("all");
  const [department, setDepartment] = useState("all");
  const [period, setPeriod] = useState("all");
  const [start, setStart] = useState(() => dayBefore(today, 29));
  const [end, setEnd] = useState(today);
  const [metric, setMetric] = useState<Metric>("votes");
  const selected = events.find(e => e.id === event);
  const available = departments.filter(d => !selected?.department_ids || selected.department_ids.includes(d.id));
  const selectedDepartment = available.find(d => d.id === department);
  function selectEvent(id: string) {
    setEvent(id);
    const scope = events.find(e => e.id === id)?.department_ids;
    if (scope && !scope.includes(department)) setDepartment("all");
  }
  const custom = period === "custom";
  const from = custom ? start : period === "all" ? "" : dayBefore(today, Number(period)-1);
  const to = custom ? end : today;
  const params = new URLSearchParams({to});
  if (from) params.set("from",from);
  if (selected) params.set("event",selected.id);
  if (selectedDepartment) params.set("department",selectedDepartment.id);
  const invalid = custom && (!from || !to || from > to || to > today || from < "2000-01-01");
  const dateClass = "h-10 min-w-0 w-full rounded-xl border border-[var(--edge)] px-2 text-sm";
  return (
    <div className="@container min-w-0 space-y-4 text-[var(--title)]">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 @min-[700px]:grid-cols-[minmax(0,16rem)_minmax(0,14rem)_minmax(0,13rem)_auto] @min-[700px]:justify-start">
        <GalleryCombobox label="Sự kiện thống kê" variant="filter" className="col-span-2 w-full @min-[700px]:col-span-1"
          options={[{value: "all",label: "Tất cả sự kiện"}, ...events.map(e => ({value:e.id,label:e.name}))]}
          value={selected?.id ?? "all"} onChange={selectEvent} />
        <GalleryCombobox label="Khoa thống kê" variant="filter" className="col-span-2 w-full @min-[700px]:col-span-1"
          options={[{value:"all",label:"Tất cả khoa"}, ...available.map(d => ({value:d.id,label:d.name}))]}
          value={selectedDepartment?.id ?? "all"} onChange={setDepartment} />
        <GalleryCombobox label="Khoảng thời gian" variant="filter" className="w-full"
          options={periods} value={period} onChange={setPeriod} />
        <button type="button" title="Làm mới" aria-label="Làm mới thống kê"
          onClick={() => { setToday(localDay()); setRefresh(n => n+1); }}
          className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full border border-[var(--edge)] hover:bg-[var(--surface)] sm:size-9">
          <RefreshCw size={15} />
        </button>
        {custom && <div className="col-span-full grid w-full max-w-sm grid-cols-2 gap-2 text-xs">
          <label>Từ ngày<input className={dateClass} type="date" min="2000-01-01" max={end || today}
            value={start} onChange={e=>setStart(e.target.value)} /></label>
          <label>Đến ngày<input className={dateClass} type="date" min={start} max={today}
            value={end} onChange={e=>setEnd(e.target.value)} /></label>
        </div>}
      </div>
      {invalid ? <p role="alert">Chọn khoảng ngày hợp lệ đến hôm nay</p> :
        <Report onClearDepartment={()=>setDepartment("all")} key={params.toString()+":"+refresh} query={params.toString()} metric={metric} onMetric={setMetric} />}
    </div>
  );
}

function Report({query,metric,onMetric,onClearDepartment}: {onClearDepartment:()=>void; query:string; metric:Metric; onMetric:(value:Metric)=>void}) {
  const [report,setReport] = useState<DashboardReport | null>(null);
  const [error,setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/admin/dashboard?"+query,{signal:controller.signal})
      .then(response => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then(setReport)
      .catch(()=>{ if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  },[query]);
  if (error) return <p role="alert">Không thể tải thống kê. Vui lòng bấm Làm mới để thử lại.</p>;
  if (!report) return <p role="status" className="py-10 text-center text-sm text-[var(--subtle)]">Đang tải thống kê…</p>;
  if (report.departmentUnavailable) return (
    <div role="status" className="rounded-xl border border-[var(--edge)] bg-[var(--surface)] p-4 text-sm">
      Bản chốt của sự kiện này chưa lưu thông tin khoa.
      <button type="button" className="ml-1 cursor-pointer font-medium text-[var(--accent)] underline underline-offset-4"
        onClick={onClearDepartment}>Xem tất cả khoa</button>
    </div>
  );
  return <>
    {report.finalized && <p className="text-sm text-[var(--subtle)]">Đang xem dữ liệu đã chốt theo khoảng thời gian đã chọn</p>}
    <DashboardView data={{...report, top:report.leaders[metric]}} metric={metric} onMetric={onMetric}/>
  </>;
}
