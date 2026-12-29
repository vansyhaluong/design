"use client";

import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { GalleryCombobox } from "@/components/shared/GalleryCombobox";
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

export function AdminDashboard({ events }: { events: ExhibitionEvent[] }) {
  const [refresh, setRefresh] = useState(0);
  const [today, setToday] = useState(localDay);
  const [event, setEvent] = useState("all");
  const [period, setPeriod] = useState("all");
  const [start, setStart] = useState(() => dayBefore(today, 29));
  const [end, setEnd] = useState(today);
  const [metric, setMetric] = useState<Metric>("votes");
  const selected = events.some(e => e.id === event) ? event : "all";
  const custom = period === "custom";
  const from = custom ? start : period === "all" ? "" : dayBefore(today, Number(period)-1);
  const to = custom ? end : today;
  const params = new URLSearchParams({to});
  if (from) params.set("from",from);
  if (selected !== "all") params.set("event",selected);
  const invalid = custom && (!from || !to || from > to || to > today || from < "2000-01-01");
  const dateClass = "h-10 min-w-0 w-full rounded-xl border border-[var(--edge)] px-2 text-sm";
  return (
    <div className="min-w-0 space-y-4 text-[var(--title)]">
      <div className="flex flex-wrap items-center gap-2">
        <GalleryCombobox label="Sự kiện thống kê" variant="filter" className="w-full sm:w-64"
          options={[{value: "all",label: "Tất cả sự kiện"}, ...events.map(e => ({value:e.id,label:e.name}))]}
          value={selected} onChange={setEvent} />
        <GalleryCombobox label="Khoảng thời gian" variant="filter" className="min-w-0 flex-1 sm:flex-none sm:w-52"
          options={periods} value={period} onChange={setPeriod} />
        <button type="button" title="Làm mới" aria-label="Làm mới thống kê"
          onClick={() => { setToday(localDay()); setRefresh(n => n+1); }}
          className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full border border-[var(--edge)] hover:bg-[var(--surface)] sm:size-9">
          <RefreshCw size={15} />
        </button>
        {custom && <div className="grid w-full max-w-sm grid-cols-2 gap-2 text-xs">
          <label>Từ ngày<input className={dateClass} type="date" min="2000-01-01" max={end || today}
            value={start} onChange={e=>setStart(e.target.value)} /></label>
          <label>Đến ngày<input className={dateClass} type="date" min={start} max={today}
            value={end} onChange={e=>setEnd(e.target.value)} /></label>
        </div>}
      </div>
      {invalid ? <p role="alert">Chọn khoảng ngày hợp lệ đến hôm nay</p> :
        <Report key={params.toString()+":"+refresh} query={params.toString()} metric={metric} onMetric={setMetric} />}
      <details className="text-xs leading-5 text-[var(--subtle)]">
        <summary className="cursor-pointer">Cách tính số liệu</summary>
        <p>Phần xét duyệt lọc bài theo ngày nộp và lượt xử lý theo ngày thực hiện. Tỷ lệ duyệt bằng số bài đã duyệt chia cho tổng số bài đã duyệt và bị từ chối. Bài chờ duyệt và đã ẩn không tính vào tỷ lệ này.</p>
        <p>Tác phẩm và tác giả tính theo ngày duyệt gần nhất của bài đang công khai, dùng ngày nộp nếu thiếu ngày duyệt. Tác giả được tính theo MSSV, bài cũ thiếu MSSV được nhóm theo họ tên. Báo cáo đã chốt giữ cách tính tại thời điểm chốt. Mỗi bộ sưu tập tính một bài. Một bài có thể thuộc nhiều chủ đề.</p>
        <p>Tương tác tính theo ngày phát sinh trên các bài đang công khai, theo giờ Việt Nam. Chỉ tính phiếu còn hiệu lực trong lịch sử bình chọn, không cộng điểm mẫu.</p>
        <p>Mỗi lần bắt đầu tải ảnh hoặc tệp ZIP tính một lượt kể từ khi triển khai thống kê.</p>
      </details>
    </div>
  );
}

function Report({query,metric,onMetric}: {query:string; metric:Metric; onMetric:(value:Metric)=>void}) {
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
  return <>
    {report.finalized && <p className="text-sm text-[var(--subtle)]">Đang xem dữ liệu đã chốt theo khoảng thời gian đã chọn</p>}
    {report.departments.length>0 && <section className="rounded-2xl border border-[var(--edge)] px-4 py-3">
      <h2 className="mb-2 text-sm font-semibold">Tác phẩm đã duyệt theo khoa</h2>
      <table className="w-full text-left text-sm tabular-nums">
        <thead className="text-xs text-[var(--subtle)]"><tr>
          <th className="font-medium">Khoa</th><th className="w-20 text-right font-medium">Tác phẩm</th><th className="w-16 text-right font-medium">Tác giả</th>
        </tr></thead>
        <tbody>{report.departments.map(d=><tr key={d.name} className="border-b border-[var(--edge)] last:border-0">
          <th scope="row" className="wrap-anywhere py-2 font-normal">{d.name}</th>
          <td className="text-right">{d.artworks}</td><td className="text-right">{d.authors}</td>
        </tr>)}</tbody>
      </table>
    </section>}
    <DashboardView data={{...report, top:report.leaders[metric]}} metric={metric} onMetric={onMetric}/>
  </>;
}
