'use client';

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { ComparisonMetric, ComparisonProps, PeriodStats } from "@/lib/comparison-types";
import s from "./ComparisonView.module.css";

const NA = "Chưa có dữ liệu";
const numFmt = new Intl.NumberFormat("vi-VN", {maximumFractionDigits:2});
const pctFmt = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });
const dateFmt = new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric" });
const PHASE: Record<PeriodStats["phase"], [string, string]> = { UPCOMING: ["Sắp diễn ra", "upcoming"], ACTIVE: ["Đang diễn ra", "active"], ENDED: ["Đã kết thúc", "ended"] };
const METRICS: [ComparisonMetric, string][] = [["votes", "Bình chọn"], ["downloads", "Lượt tải"]];

const isNum = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);
const fmtNum = (v: number | null | undefined) => (isNum(v) ? numFmt.format(v) : NA);
const fmtDate = (iso: string) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? iso : dateFmt.format(d); };
const fmtChange = (v: number | null): [string, string] =>
  !isNum(v) ? ["—", "na"] : v === 0 ? ["0%", "zero"] : v > 0 ? [`+${pctFmt.format(v)}%`, "up"] : [`−${pctFmt.format(Math.abs(v))}%`, "down"];
const isEmptyPeriod = (p: PeriodStats) => p.phase === "UPCOMING" || (p.artworks === null && p.themes.length === 0);

function niceTicks(hi: number) {
  if (!isNum(hi) || hi <= 0) return { max: 4, ticks: [0, 1, 2, 3, 4] };
  const r = hi / 4, m = 10 ** Math.floor(Math.log10(r)), n = r / m;
  const step = Math.max(1, Math.ceil((n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * m));
  const max = Math.ceil(hi / step) * step;
  return { max, ticks: Array.from({ length: max / step + 1 }, (_, i) => i * step) };
}

function seriesGeom(days: number[], map: Map<number, number | null>, gx: (i: number) => number, gy: (v: number) => number) {
  const paths: string[] = [];
  const singles: { x: number; y: number; d: number }[] = [];
  let run: { x: number; y: number; d: number }[] = [];
  const flush = () => {
    if (run.length > 1) paths.push(run.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" "));
    else if (run.length === 1) singles.push(run[0]);
    run = [];
  };
  days.forEach((d, i) => { const v = map.get(d); if (isNum(v)) run.push({ x: gx(i), y: gy(v), d }); else flush(); });
  flush();
  return { paths, singles };
}

function DailyChart({ periods, metric, onMetric }: Pick<ComparisonProps, "periods" | "metric" | "onMetric">) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const { days, maps, counts, max, ticks } = useMemo(() => {
    const m: [Map<number, number | null>, Map<number, number | null>] = [new Map(), new Map()];
    const daySet = new Set<number>();
    const c = [0, 0];
    let hi = 0;
    periods.forEach((p, idx) => p.daily.forEach((pt) => {
      const v = pt[metric];
      m[idx].set(pt.day, v);
      if (isNum(v)) { daySet.add(pt.day); c[idx] += 1; if (v > hi) hi = v; }
    }));
    const sorted = [...daySet].sort((a, b) => a - b);
    return { days: sorted, maps: m, counts: c, ...niceTicks(hi) };
  }, [periods, metric]);

  const hasData = days.length > 0;
  useEffect(() => {
    if (!hasData || !stageRef.current || typeof ResizeObserver === "undefined") return;
    const el = stageRef.current;
    const sync = () => { const w = Math.round(el.getBoundingClientRect().width); if (w > 0) setWidth(w); };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, [hasData]);

  const height = width < 400 ? 196 : 224;
  const pad = { top: 14, right: 14, bottom: 26, left: width < 400 ? 34 : 42 };
  const plotW = Math.max(120, width - pad.left - pad.right);
  const plotH = Math.max(100, height - pad.top - pad.bottom);
  const gx = (i: number) => (days.length <= 1 ? pad.left + plotW / 2 : pad.left + (i / (days.length - 1)) * plotW);
  const gy = (v: number) => pad.top + plotH - Math.min(1, Math.max(0, max > 0 ? v / max : 0)) * plotH;
  const segs = [seriesGeom(days, maps[0], gx, gy), seriesGeom(days, maps[1], gx, gy)];

  const xLabels = useMemo(() => {
    const last = days.length - 1;
    if (last <= 0) return new Set([0]);
    const labels = new Set([0, last]);
    const step = Math.ceil((54 * last) / Math.max(plotW, 1));
    for (let i = step; i <= last - step; i += step) labels.add(i);
    return labels;
  }, [days.length, plotW]);

  const onPtr = (e: PointerEvent<HTMLDivElement>) => {
    if (!hasData) return;
    const x = Math.min(plotW, Math.max(0, e.clientX - e.currentTarget.getBoundingClientRect().left - pad.left));
    setActiveIdx(days.length === 1 ? 0 : Math.round((x / plotW) * (days.length - 1)));
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!hasData) return;
    const moves: Record<string, (p: number | null) => number | null> = {
      ArrowRight: (p) => (p === null ? 0 : Math.min(days.length - 1, p + 1)),
      ArrowLeft: (p) => (p === null ? days.length - 1 : Math.max(0, p - 1)),
      Home: () => 0, End: () => days.length - 1, Escape: () => null,
    };
    if (e.key in moves) { e.preventDefault(); setActiveIdx(moves[e.key]); }
  };

  const safeIdx = activeIdx !== null && activeIdx < days.length ? activeIdx : null;
  const activeDay = safeIdx !== null ? days[safeIdx] ?? null : null;
  const activeX = safeIdx !== null ? gx(safeIdx) : 0;
  const metricLabel = metric === "votes" ? "Bình chọn" : "Lượt tải";
  const vals = [activeDay !== null ? maps[0].get(activeDay) ?? null : null, activeDay !== null ? maps[1].get(activeDay) ?? null : null];

  return (
    <section className={s.card} aria-labelledby="cmp-chart-title">
      <div className={s.cardHeader}>
        <div className={s.cardHeading}>
          <h2 id="cmp-chart-title" className={s.cardTitle}>So sánh theo ngày</h2>
          <p className={s.cardDesc}>{metricLabel} theo số ngày kể từ khai mạc</p>
        </div>
        <div className={s.segmented} role="group" aria-label="Chọn chỉ số biểu đồ">
          {METRICS.map(([key, label]) => <button key={key} type="button" className={s.segmentBtn} aria-pressed={metric === key} onClick={() => onMetric(key)}>{label}</button>)}
        </div>
      </div>
      {hasData && <div className={s.legendRow}>
        {periods.map((p, i) => (
          <span key={p.id} className={s.legendItem}>
            <span className={`${s.dot} ${i ? s.dot2 : s.dot1}`} aria-hidden="true" />
            <span className={s.legendName}>{p.name}</span>{counts[i] === 0 && <span className={s.naText}>({NA})</span>}
          </span>
        ))}
      </div>}
      {!hasData ? <div className={s.emptyState} role="status">{NA}</div> : (
        <div ref={stageRef} className={s.chartStage} tabIndex={0} role="group"
          aria-label={`Biểu đồ ${metricLabel.toLowerCase()} theo ngày. Dùng phím mũi tên trái phải để xem.`}
          onPointerMove={onPtr} onPointerDown={onPtr}
          onPointerLeave={(e) => { if (e.pointerType !== "touch") setActiveIdx(null); }}
          onFocus={() => { if (safeIdx === null && hasData) setActiveIdx(days.length - 1); }}
          onBlur={() => setActiveIdx(null)} onKeyDown={onKey}>
          <svg className={s.chartSvg} width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
            {ticks.map((t) => <g key={t}><line x1={pad.left} y1={gy(t)} x2={width - pad.right} y2={gy(t)} className={s.gridLine} /><text x={pad.left - 7} y={gy(t) + 4} textAnchor="end" className={s.axisText}>{numFmt.format(t)}</text></g>)}
            {days.map((d, i) => xLabels.has(i) ? <text key={d} x={gx(i)} y={height - 7} className={s.axisText} textAnchor={days.length === 1 ? "middle" : i === 0 ? "start" : i === days.length - 1 ? "end" : "middle"}>N{d}</text> : null)}
            {activeDay !== null && <line x1={activeX} y1={pad.top} x2={activeX} y2={pad.top + plotH} className={s.crosshair} />}
            {segs.map((sg, i) => <g key={i}>
              {sg.paths.map((d, k) => <path key={k} d={d} className={`${s.seriesLine} ${i ? s.line2 : s.line1}`} />)}
              {sg.singles.map((p) => <circle key={p.d} cx={p.x} cy={p.y} r={4} className={`${s.pt} ${i ? s.fill2 : s.fill1}`} />)}
              {activeDay !== null && isNum(vals[i]) && <circle cx={activeX} cy={gy(vals[i])} r={4.5} className={`${s.pt} ${i ? s.fill2 : s.fill1}`} />}
            </g>)}
          </svg>
          {activeDay !== null && (
            <div className={s.tooltip} aria-hidden="true"
              style={activeX > width * 0.54 ? { right: `${Math.max(6, width - activeX + 10)}px` } : { left: `${Math.max(6, Math.min(width - 148, activeX + 10))}px` }}>
              <div className={s.tooltipLabel}>Ngày {activeDay}</div>
              {periods.map((p, i) => <div key={p.id} className={s.tooltipRow}><span className={s.tooltipKey}><span className={`${s.dot} ${i ? s.dot2 : s.dot1}`} />{p.name}</span><span className={s.tooltipVal}>{fmtNum(vals[i])}</span></div>)}
            </div>
          )}
          <div className={s.srOnly} aria-live="polite">{activeDay !== null ? `Ngày ${activeDay}: ${periods[0].name} ${fmtNum(vals[0])}, ${periods[1].name} ${fmtNum(vals[1])}` : ""}</div>
        </div>
      )}
    </section>
  );
}

export function ComparisonView({ periods, rows, metric, onMetric }: ComparisonProps) {
  const [first, second] = periods;
  const empty = [isEmptyPeriod(first), isEmptyPeriod(second)];
  const themes = useMemo(() => {
    const m0 = new Map(first.themes.map((t) => [t.name, t.count]));
    const m1 = new Map(second.themes.map((t) => [t.name, t.count]));
    const items = [...new Set([...m0.keys(), ...m1.keys()])].map((name) => ({ name, v: [m0.get(name) ?? 0, m1.get(name) ?? 0] }));
    items.sort((x, y) => Math.max(...y.v) - Math.max(...x.v) || x.name.localeCompare(y.name, "vi"));
    return { items, max: items.reduce((hi, it) => Math.max(hi, ...it.v), 0) };
  }, [first.themes, second.themes]);

  return (
    <div className={s.root}>
      <section className={s.periodGrid} aria-label="Hai sự kiện đang so sánh">
        {periods.map((p, i) => (
          <div key={p.id} className={s.periodCard}>
            <div className={s.periodTop}>
              <span className={`${s.dot} ${i ? s.dot2 : s.dot1}`} aria-hidden="true" />
              <h2 className={s.periodName} title={p.name}>{p.name}</h2>
              <span className={s.status} data-phase={PHASE[p.phase][1]}>{PHASE[p.phase][0]}</span>
            </div>
            <p className={s.periodMeta}>{fmtDate(p.startsAt)} – {fmtDate(p.endsAt)}{p.days > 0 ? ` · Thống kê ${numFmt.format(p.days)} ngày` : ""}</p>
          </div>
        ))}
      </section>

      <section className={s.card} aria-labelledby="cmp-table-title">
        <div className={s.cardHeader}>
          <div className={s.cardHeading}>
            <h2 id="cmp-table-title" className={s.cardTitle}>Bảng so sánh chỉ số</h2>
            {periods.some(p => p.days && p.downloads === null) &&
              <p className={s.cardDesc}>Kỳ chưa ghi nhận lượt tải từ đầu sẽ không có tổng và trung bình lượt tải</p>}
          </div>
        </div>
        {rows.length === 0 ? <div className={s.emptyState}>{NA}</div> : (
          <table className={s.table}>
            <thead><tr><th>Chỉ số</th>{periods.map((p, i) => <th key={p.id}><span className={s.thInner}><span className={`${s.dot} ${i ? s.dot2 : s.dot1}`} aria-hidden="true" /><span>{p.name}</span></span></th>)}<th className={s.numCol}>Thay đổi</th></tr></thead>
            <tbody>
              {rows.map((r) => {
                const [chText, chTone] = fmtChange(r.change);
                return (
                  <tr key={r.label}>
                    <td className={s.metricCell}>{r.label}</td>
                    {[r.first, r.second].map((val, i) => <td key={i} className={s.valCell} aria-label={`${periods[i].name} ${fmtNum(val)}`}><span className={`${s.dot} ${i ? s.dot2 : s.dot1} ${s.mobileDot}`} aria-hidden="true" /><span className={val === null ? s.naText : s.numText}>{fmtNum(val)}</span></td>)}
                    <td className={s.changeCell}><span className={s.badge} data-tone={chTone}>{chText}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      <div className={s.bottomGrid}>
        <DailyChart periods={periods} metric={metric} onMetric={onMetric} />
        <section className={s.card} aria-labelledby="cmp-themes-title">
          <div className={s.cardHeader}>
            <div className={s.cardHeading}>
              <h2 id="cmp-themes-title" className={s.cardTitle}>So sánh chủ đề</h2>
              <p className={s.cardDesc}>Số lượt gắn theo từng chủ đề</p>
            </div>
          </div>
          {themes.items.length === 0 ? <div className={s.emptyState}>{NA}</div> : (
            <ul className={s.themeList}>
              {themes.items.map((it) => (
                <li key={it.name} className={s.themeRow}>
                  <span className={s.themeName} title={it.name}>{it.name}</span>
                  <div className={s.themeBars}>
                    {[0, 1].map((i) => (
                      <div key={i} className={s.barPair}>
                        <div className={`${s.barTrack} ${empty[i] ? s.barTrackEmpty : ""}`}>
                          {!empty[i] && it.v[i] > 0 && themes.max > 0 && (
                            <span className={`${s.barFill} ${i ? s.fill2 : s.fill1}`} style={{ width: `${Math.max(3, (it.v[i] / themes.max) * 100)}%` }} />
                          )}
                        </div>
                        <span className={empty[i] ? s.naText : s.barVal}>{empty[i] ? NA : numFmt.format(it.v[i])}</span>
                      </div>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
