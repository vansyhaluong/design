"use client";

import { useEffect, useState } from "react";
import { ArrowLeftRight, RefreshCw } from "lucide-react";
import { GalleryCombobox } from "@/components/shared/GalleryCombobox";
import { comparisonRows, initialPair } from "@/lib/comparison";
import type { ComparisonMetric, ComparisonProps } from "@/lib/comparison-types";
import type { ExhibitionEvent } from "@/types/database";
import { ComparisonView } from "./ComparisonView";

export function AdminComparison({ events }: { events: ExhibitionEvent[] }) {
  const [now, setNow] = useState(Date.now);
  const [selection, setSelection] = useState(() => initialPair(events, now));
  const [matched, setMatched] = useState(false);
  const [metric, setMetric] = useState<ComparisonMetric>("votes");
  if (events.length < 2) return <p className="text-sm text-[var(--subtle)]">Cần ít nhất hai sự kiện để so sánh</p>;

  const [first, second] = selection.every(id => events.some(e => e.id === id))
    ? selection : initialPair(events, now);
  const options = events.map(e => ({value:e.id, label:e.name}));
  const started = events.filter(e => (e.id===first || e.id===second) && Date.parse(e.starts_at)<=now).length===2;
  const query = new URLSearchParams({first, second, matched:started && matched ? "1":"0"}).toString();
  const button = "grid size-9 shrink-0 cursor-pointer place-items-center rounded-full border border-[var(--edge)] hover:bg-[var(--surface)]";
  return (
    <div className="space-y-4 text-[var(--title)]">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:grid-cols-[minmax(0,16rem)_auto_minmax(0,16rem)_auto]">
        <GalleryCombobox label="Kỳ gốc" variant="filter" value={first}
          options={options.map(o=>({...o,disabled:o.value===second}))}
          onChange={id=>setSelection([id,second])}/>
        <button type="button" className={button} aria-label="Đảo hai kỳ" title="Đảo hai kỳ"
          onClick={()=>setSelection([second,first])}><ArrowLeftRight className="rotate-90 sm:rotate-0" size={16}/></button>
        <GalleryCombobox label="Kỳ đối chiếu" variant="filter" value={second}
          options={options.map(o=>({...o,disabled:o.value===first}))}
          onChange={id=>setSelection([first,id])}/>
        <button type="button" className={button} aria-label="Làm mới so sánh" title="Làm mới"
          onClick={()=>setNow(Date.now())}><RefreshCw size={15}/></button>
      </div>
      {started ? <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="size-4 accent-[var(--accent)]" checked={matched}
          onChange={e=>setMatched(e.target.checked)}/> So sánh cùng thời lượng từ lúc khai mạc
      </label> : <p className="text-sm text-[var(--subtle)]">Chỉ tính thay đổi khi cả hai kỳ đã khai mạc</p>}
      <Report key={query+now} query={query} metric={metric} onMetric={setMetric}/>
      <details className="text-xs leading-5 text-[var(--subtle)]">
        <summary className="cursor-pointer">Cách so sánh</summary>
        <p>Thay đổi tính từ kỳ thứ nhất sang kỳ thứ hai. Dấu gạch ngang biểu thị thiếu dữ liệu hoặc kỳ gốc bằng 0.</p>
        <p>Mỗi ngày tính từ giờ khai mạc trong 24 giờ, phần ngày cuối tính một ngày. Chế độ cùng thời lượng dùng khoảng ngắn hơn tính đến hiện tại hoặc khi kết thúc.</p>
        <p>Chỉ tính bài công khai đã duyệt trước khi hết khoảng so sánh. Tác giả được nhóm theo MSSV, bài cũ thiếu MSSV được nhóm theo họ tên. Kỳ đã chốt giữ cách tính khi chốt. Bình chọn và lượt tải tính trong khoảng diễn ra từng kỳ. Lượt tải chỉ có tổng nếu đã ghi nhận từ đầu kỳ.</p>
      </details>
    </div>
  );
}

function Report({query, metric, onMetric}: Pick<ComparisonProps,"metric"|"onMetric"> & { query:string }) {
  const [periods,setPeriods] = useState<ComparisonProps["periods"] | null>(null);
  const [error,setError] = useState(false);
  useEffect(()=>{
    const controller = new AbortController();
    fetch("/api/admin/comparison?"+query,{signal:controller.signal})
      .then(response=>{
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then(setPeriods)
      .catch(()=>{ if (!controller.signal.aborted) setError(true); });
    return ()=>controller.abort();
  },[query]);
  if (error) return <p role="alert">Không thể tải dữ liệu so sánh. Hãy thử làm mới.</p>;
  if (!periods) return <p role="status" className="py-10 text-center text-sm">Đang tải dữ liệu so sánh…</p>;
  return <ComparisonView periods={periods} rows={comparisonRows(periods)} metric={metric} onMetric={onMetric}/>;
}
