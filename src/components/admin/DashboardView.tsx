"use client";
import { ReviewStatsCard } from "./ReviewStatsCard";

import Link from "next/link";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import {
  Activity,
  BarChart3,
  CheckCircle2,
  Download,
  Heart,
  Image as ImageIcon,
  Images,
  PieChart,
  Plus,
  Users,
  XCircle,
} from "lucide-react";
import type { DashboardData, DashboardProps, Metric } from "@/lib/dashboard-types";
import styles from "./DashboardView.module.css";

const numberFmt = new Intl.NumberFormat("vi-VN");
const timeFmt = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  hour: "2-digit",
  minute: "2-digit",
  day: "2-digit",
  month: "2-digit",
});

type SeriesMeta = {
  key: Metric;
  label: string;
  unit: string;
  shortLabel: string;
  color: string;
};

const SERIES_META: SeriesMeta[] = [
  {
    key: "votes",
    label: "Bình chọn",
    shortLabel: "Bình chọn",
    unit: "lượt",
    color: "var(--series-votes)",
  },
  {
    key: "downloads",
    label: "Lượt tải",
    shortLabel: "Lượt tải",
    unit: "lượt",
    color: "var(--series-downloads)",
  },
];

const DONUT_COLORS = [
  "var(--donut-1)",
  "var(--donut-2)",
  "var(--donut-3)",
  "var(--donut-4)",
  "var(--donut-5)",
  "var(--donut-6)",
];

function formatNumber(value: number): string {
  return numberFmt.format(Number.isFinite(value) ? value : 0);
}

function formatActivityTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return timeFmt.format(date);
}

function computeNiceTicks(maxValue: number): { max: number; ticks: number[] } {
  if (!Number.isFinite(maxValue) || maxValue <= 0) {
    return { max: 4, ticks: [0, 1, 2, 3, 4] };
  }
  const targetSteps = 4;
  const roughStep = maxValue / targetSteps;
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const normalized = roughStep / magnitude;
  let step: number;
  if (normalized <= 1) step = 1 * magnitude;
  else if (normalized <= 2) step = 2 * magnitude;
  else if (normalized <= 5) step = 5 * magnitude;
  else step = 10 * magnitude;
  step = Math.max(1, Math.ceil(step));

  const max = Math.ceil(maxValue / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= max; v += step) ticks.push(v);
  return { max, ticks };
}

function getActivityIcon(action: string) {
  const lower = action.toLowerCase();
  if (lower.includes("từ chối") || lower.includes("reject") || lower.includes("xóa")) {
    return XCircle;
  }
  if (lower.includes("duyệt") || lower.includes("approve") || lower.includes("chấp nhận")) {
    return CheckCircle2;
  }
  if (lower.includes("tải") || lower.includes("download")) return Download;
  if (lower.includes("bình chọn") || lower.includes("vote") || lower.includes("tim")) return Heart;
  if (lower.includes("nộp") || lower.includes("tạo") || lower.includes("đăng") || lower.includes("gửi")) {
    return Plus;
  }
  return Activity;
}

function TrendChartCard({ series }: { series: DashboardData["series"] }) {
  const gradientId = `dash-votes-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const stageRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [visible, setVisible] = useState<Record<Metric, boolean>>({
    votes: true,
    downloads: true,
  });
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const seriesTotals = useMemo(() => {
    return series.reduce<Record<Metric, number>>(
      (acc, point) => {
        acc.votes += point.votes || 0;
        acc.downloads += point.downloads || 0;
        return acc;
      },
      { votes: 0, downloads: 0 },
    );
  }, [series]);

  const activeSeries = useMemo(
    () => SERIES_META.filter((meta) => visible[meta.key]),
    [visible],
  );

  const hasChart = activeSeries.some(({ key }) => seriesTotals[key] > 0);

  useEffect(() => {
    if (!hasChart) return;
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const update = () => {
      const next = Math.round(el.getBoundingClientRect().width);
      if (next > 0) setWidth(next);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasChart]);

  const height = width < 420 ? 196 : 228;
  const pad = { top: 14, right: 18, bottom: 28, left: width < 420 ? 36 : 44 };
  const plotW = Math.max(120, width - pad.left - pad.right);
  const plotH = Math.max(100, height - pad.top - pad.bottom);

  const { max, ticks } = useMemo(() => {
    let highest = 0;
    for (const point of series) {
      for (const meta of activeSeries) {
        if (point[meta.key] > highest) highest = point[meta.key];
      }
    }
    return computeNiceTicks(highest);
  }, [series, activeSeries]);

  const getX = (index: number) => {
    if (series.length <= 1) return pad.left + plotW / 2;
    return pad.left + (index / (series.length - 1)) * plotW;
  };

  const getY = (value: number) => {
    const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
    return pad.top + plotH - ratio * plotH;
  };

  const xLabels = useMemo(() => {
    const last = series.length - 1;
    if (last <= 0) return new Set([0]);
    const labels = new Set([0, last]);
    const spacing = series[0].label.length > 5 ? 81 : 60;
    const step = Math.ceil(spacing * last / Math.max(plotW, 1));
    for (let i = step; i <= last - step; i += step) labels.add(i);
    return labels;
  }, [series, plotW]);

  const updatePointerIndex = (event: PointerEvent<HTMLDivElement>) => {
    if (series.length === 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - rect.left - pad.left;
    if (series.length === 1) {
      setActiveIndex(0);
      return;
    }
    const clamped = Math.min(plotW, Math.max(0, x));
    const idx = Math.round((clamped / plotW) * (series.length - 1));
    setActiveIndex(idx);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (series.length === 0) return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      setActiveIndex((prev) => (prev === null ? 0 : Math.min(series.length - 1, prev + 1)));
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      setActiveIndex((prev) => (prev === null ? series.length - 1 : Math.max(0, prev - 1)));
    } else if (event.key === "Home") {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActiveIndex(series.length - 1);
    } else if (event.key === "Escape") {
      setActiveIndex(null);
    }
  };

  const toggleSeries = (key: Metric) => {
    setVisible((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const activePoint = activeIndex !== null ? series[activeIndex] ?? null : null;
  const activeX = activeIndex !== null ? getX(activeIndex) : 0;
  const alignRight = activeX > width * 0.54;

  const votesAreaPath =
    visible.votes && series.length >= 2
      ? `${series
          .map((p, i) => `${i === 0 ? "M" : "L"}${getX(i).toFixed(1)},${getY(p.votes).toFixed(1)}`)
          .join(" ")} L${getX(series.length - 1).toFixed(1)},${(pad.top + plotH).toFixed(1)} L${getX(0).toFixed(1)},${(pad.top + plotH).toFixed(1)} Z`
      : "";

  const liveAnnouncement = activePoint
    ? `${activePoint.label}: ${activeSeries
        .map((m) => `${m.label} ${formatNumber(activePoint[m.key])}`)
        .join(", ")}`
    : "";

  return (
    <section className={styles.card} aria-labelledby="dashboard-trend-title">
      <div className={styles.cardHeader}>
        <div className={styles.cardHeading}>
          <h2 id="dashboard-trend-title" className={styles.cardTitle}>
            Xu hướng tương tác
          </h2>
          {hasChart && <p className={styles.cardDesc}>Chạm hoặc di chuột lên biểu đồ để xem chi tiết</p>}
        </div>
        <div className={styles.legendRow} role="group" aria-label="Bật tắt chỉ số biểu đồ">
          {SERIES_META.map((meta) => (
            <button
              key={meta.key}
              type="button"
              className={styles.legendBtn}
              aria-pressed={visible[meta.key]}
              onClick={() => toggleSeries(meta.key)}
            >
              <span
                aria-hidden="true"
                className={styles.legendSwatch}
                style={{
                  color: meta.color,
                  backgroundColor: meta.color,
                }}
              />
              <span>{meta.label}</span>
              <span className={styles.legendCount}>{formatNumber(seriesTotals[meta.key])}</span>
            </button>
          ))}
        </div>
      </div>

      {!hasChart ? (
        <div className={styles.emptyState} role="status">
          <BarChart3 size={18} aria-hidden="true" />
          <span>{activeSeries.length === 0
            ? "Chọn ít nhất một chỉ số để xem biểu đồ"
            : activeSeries.length === SERIES_META.length
              ? "Chưa có tương tác trong khoảng thời gian này"
              : "Các chỉ số đang chọn chưa có tương tác"}</span>
        </div>
      ) : (
        <div
          ref={stageRef}
          className={styles.chartStage}
          tabIndex={0}
          role="group"
          aria-label="Biểu đồ đường xu hướng tương tác. Dùng phím mũi tên trái và phải để duyệt từng mốc."
          onPointerMove={updatePointerIndex}
          onPointerDown={updatePointerIndex}
            onPointerLeave={event => { if (event.pointerType !== "touch") setActiveIndex(null); }}
          onFocus={() => {
            if (activeIndex === null && series.length > 0) setActiveIndex(series.length - 1);
          }}
          onBlur={() => setActiveIndex(null)}
          onKeyDown={handleKeyDown}
        >
          <svg
            className={styles.chartSvg}
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--series-votes)" stopOpacity="0.18" />
                <stop offset="100%" stopColor="var(--series-votes)" stopOpacity="0" />
              </linearGradient>
            </defs>

            {ticks.map((tick) => {
              const y = getY(tick);
              return (
                <g key={tick}>
                  <line
                    x1={pad.left}
                    y1={y}
                    x2={width - pad.right}
                    y2={y}
                    className={tick === 0 ? styles.axisLine : styles.gridLine}
                  />
                  <text
                    x={pad.left - 8}
                    y={y + 4}
                    textAnchor="end"
                    className={styles.axisText}
                  >
                    {formatNumber(tick)}
                  </text>
                </g>
              );
            })}

            {series.map((point, index) => {
              const isEdge = index === series.length - 1;
              if (!xLabels.has(index)) return null;
              const anchor =
                series.length === 1
                  ? "middle"
                  : index === 0
                    ? "start"
                    : isEdge
                      ? "end"
                      : "middle";
              return (
                <text
                  key={`${point.label}-${index}`}
                  x={getX(index)}
                  y={height - 8}
                  textAnchor={anchor}
                  className={styles.axisText}
                >
                  {point.label}
                </text>
              );
            })}

            {votesAreaPath && <path d={votesAreaPath} fill={`url(#${gradientId})`} />}

            {activePoint && (
              <line
                x1={activeX}
                y1={pad.top}
                x2={activeX}
                y2={pad.top + plotH}
                className={styles.crosshair}
              />
            )}

            {activeSeries.map((meta) => {
              const pathD = series
                .map(
                  (p, i) =>
                    `${i === 0 ? "M" : "L"}${getX(i).toFixed(1)},${getY(p[meta.key]).toFixed(1)}`,
                )
                .join(" ");
              return (
                <g key={meta.key}>
                  {series.length > 1 && (
                    <path
                      d={pathD}
                      className={styles.seriesLine}
                      style={{ stroke: meta.color }}
                    />
                  )}
                  {series.length === 1 && (
                    <circle
                      cx={getX(0)}
                      cy={getY(series[0][meta.key])}
                      r={4.5}
                      className={styles.pointDot}
                      style={{ fill: meta.color }}
                    />
                  )}
                  {activePoint && activeIndex !== null && (
                    <circle
                      cx={activeX}
                      cy={getY(activePoint[meta.key])}
                      r={4.5}
                      className={styles.pointDot}
                      style={{ fill: meta.color }}
                    />
                  )}
                </g>
              );
            })}
          </svg>

          {activePoint && (
            <div
              className={styles.tooltip}
              aria-hidden="true"
              style={
                alignRight
                  ? { right: `${Math.max(6, width - activeX + 12)}px` }
                  : { left: `${Math.max(6, Math.min(width - 140, activeX + 12))}px` }
              }
            >
              <div className={styles.tooltipLabel}>{activePoint.label}</div>
              <ul className={styles.tooltipList}>
                {activeSeries.map((meta) => (
                  <li key={meta.key} className={styles.tooltipRow}>
                    <span className={styles.tooltipKey}>
                      <span
                        className={styles.tooltipDot}
                        style={{ backgroundColor: meta.color }}
                      />
                      <span>{meta.label}</span>
                    </span>
                    <span className={styles.tooltipVal}>
                      {formatNumber(activePoint[meta.key])}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className={styles.srOnly} aria-live="polite">
            {liveAnnouncement}
          </div>
          <table className={styles.srOnly}>
            <caption>Dữ liệu xu hướng tương tác</caption>
            <thead>
              <tr>
                <th>Mốc</th>
                {activeSeries.map((m) => (
                  <th key={m.key}>{m.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {series.map((p, i) => (
                <tr key={`${p.label}-${i}`}>
                  <td>{p.label}</td>
                  {activeSeries.map((m) => (
                    <td key={m.key}>{formatNumber(p[m.key])}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

type DonutSlice = {
  name: string;
  count: number;
  pct: number;
  color: string;
  dashArray: string;
  dashOffset: number;
};

function ThemeDonutCard({ themes }: { themes: DashboardData["themes"] }) {
  const [activeSlice, setActiveSlice] = useState<number | null>(null);

  const { slices, total } = useMemo(() => {
    const valid = themes.filter((t) => t.count > 0);
    const sum = valid.reduce((acc, t) => acc + t.count, 0);
    if (sum === 0) return { slices: [] as DonutSlice[], total: 0 };

    const sorted = [...valid].sort((a, b) => b.count - a.count);
    const grouped =
      sorted.length > 6
        ? [
            ...sorted.slice(0, 5),
            {
              name: "Khác",
              count: sorted.slice(5).reduce((acc, item) => acc + item.count, 0),
            },
          ]
        : sorted;

    const gap = grouped.length > 1 ? 0.65 : 0;
    let cursor = 0;
    const built = grouped.map((item, idx) => {
      const rawPct = (item.count / sum) * 100;
      const drawLen = Math.max(0.4, rawPct - gap);
      const slice: DonutSlice = {
        name: item.name,
        count: item.count,
        pct: Math.round(rawPct),
        color: DONUT_COLORS[idx % DONUT_COLORS.length],
        dashArray: `${drawLen} ${100 - drawLen}`,
        dashOffset: -cursor,
      };
      cursor += rawPct;
      return slice;
    });

    return { slices: built, total: sum };
  }, [themes]);

  const focused = activeSlice !== null ? slices[activeSlice] ?? null : null;

  return (
    <section className={styles.card} aria-labelledby="dashboard-themes-title">
      <div className={styles.cardHeader}>
        <div className={styles.cardHeading}>
          <h2 id="dashboard-themes-title" className={styles.cardTitle}>
            Phân bố chủ đề
          </h2>
          <p className={styles.cardDesc}>Một tác phẩm có thể thuộc nhiều chủ đề</p>
        </div>
      </div>

      {slices.length === 0 ? (
        <div className={styles.emptyState}>
          <PieChart size={18} aria-hidden="true" />
          <span>Chưa có dữ liệu chủ đề</span>
        </div>
      ) : (
        <div className={styles.donutBody}>
          <div className={styles.donutWrap}>
            <svg className={styles.donutSvg} viewBox="0 0 180 180" aria-hidden="true">
              <circle cx="90" cy="90" r="68" className={styles.donutTrack} />
              {slices.map((slice, idx) => {
                const isActive = activeSlice === idx;
                const isMuted = activeSlice !== null && !isActive;
                return (
                  <circle
                    key={`${slice.name}-${idx}`}
                    cx="90"
                    cy="90"
                    r="68"
                    pathLength={100}
                    strokeDasharray={slice.dashArray}
                    strokeDashoffset={slice.dashOffset}
                    style={{ stroke: slice.color }}
                    className={`${styles.donutSlice} ${isActive ? styles.donutSliceActive : ""} ${
                      isMuted ? styles.donutSliceMuted : ""
                    }`}
                    onPointerEnter={() => setActiveSlice(idx)}
                    onPointerLeave={() => setActiveSlice(null)}
                    onClick={() => setActiveSlice((prev) => (prev === idx ? null : idx))}
                  />
                );
              })}
            </svg>
            <div className={styles.donutCenter}>
              <span className={styles.donutValue}>
                {focused ? formatNumber(focused.count) : formatNumber(total)}
              </span>
              <span className={styles.donutCaption} title={focused ? focused.name : "Tổng cộng"}>
                {focused ? `${focused.pct}% · ${focused.name}` : "Lượt gắn"}
              </span>
            </div>
          </div>

          <ul className={styles.donutLegend}>
            {slices.map((slice, idx) => {
              const isActive = activeSlice === idx;
              const isMuted = activeSlice !== null && !isActive;
              return (
                <li key={`${slice.name}-${idx}`}>
                  <button
                    type="button"
                    className={styles.donutLegendBtn}
                    data-active={isActive}
                    data-muted={isMuted}
                    aria-pressed={isActive}
                    onPointerEnter={() => setActiveSlice(idx)}
                    onPointerLeave={() => setActiveSlice(null)}
                    onFocus={() => setActiveSlice(idx)}
                    onBlur={() => setActiveSlice(null)}
                    onClick={() => setActiveSlice((prev) => (prev === idx ? null : idx))}
                  >
                    <span
                      className={styles.donutDot}
                      style={{ backgroundColor: slice.color }}
                      aria-hidden="true"
                    />
                    <span className={styles.donutName} title={slice.name}>
                      {slice.name}
                    </span>
                    <span className={styles.donutMeta}>
                      <span className={styles.donutCount}>{formatNumber(slice.count)}</span>
                      <span className={styles.donutPct}>{slice.pct}%</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

function TopArtworksCard({
  top,
  metric,
  onMetric,
}: {
  top: DashboardData["top"];
  metric: Metric;
  onMetric: (metric: Metric) => void;
}) {
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const activeMeta = SERIES_META.find((m) => m.key === metric) ?? SERIES_META[0];
  const maxVal = useMemo(() => {
    let highest = 0;
    for (const item of top) {
      if (item[metric] > highest) highest = item[metric];
    }
    return highest;
  }, [top, metric]);

  return (
    <section className={styles.card} aria-labelledby="dashboard-top-title">
      <div className={styles.cardHeader}>
        <div className={styles.cardHeading}>
          <h2 id="dashboard-top-title" className={styles.cardTitle}>
            Tác phẩm nổi bật
          </h2>
          <p className={styles.cardDesc}>Xếp theo {activeMeta.label.toLowerCase()}</p>
        </div>
        <div className={styles.segmented} role="group" aria-label="Chọn chỉ số xếp hạng">
          {SERIES_META.map((meta) => (
            <button
              key={meta.key}
              type="button"
              className={styles.segmentBtn}
              aria-pressed={metric === meta.key}
              onClick={() => onMetric(meta.key)}
            >
              {meta.shortLabel}
            </button>
          ))}
        </div>
      </div>

      {top.length === 0 ? (
        <div className={styles.emptyState}>
          <Images size={18} aria-hidden="true" />
          <span>{metric === "downloads" ? "Chưa có lượt tải xuống" : "Chưa có lượt bình chọn"}</span>
        </div>
      ) : (
        <ol className={styles.topList}>
          {top.map((item, idx) => {
            const value = item[metric] ?? 0;
            const widthPct = maxVal > 0 ? Math.max(2, Math.round((value / maxVal) * 100)) : 0;
            const showImage = Boolean(item.image) && !brokenImages[item.id];
            return (
              <li key={item.id} className={styles.topItem}>
                <span
                  aria-hidden="true"
                  className={styles.topBar}
                  style={{ width: `${widthPct}%` }}
                />
                <span className={`${styles.rank} ${idx === 0 ? styles.rankFirst : ""}`}>
                  {idx + 1}
                </span>
                <span className={styles.thumb}>
                  {showImage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.image as string}
                      alt={item.title}
                      loading="lazy"
                      className={styles.thumbImg}
                      onError={() =>
                        setBrokenImages((prev) => ({ ...prev, [item.id]: true }))
                      }
                    />
                  ) : (
                    <ImageIcon size={16} aria-hidden="true" />
                  )}
                </span>
                <div className={styles.topInfo}>
                  {item.slug ? (
                    <Link
                      href={`/artwork/${encodeURIComponent(item.slug)}`}
                      className={styles.topLink}
                      title={item.title}
                    >
                      {item.title}
                    </Link>
                  ) : (
                    <span className={styles.topLink} title={item.title}>
                      {item.title}
                    </span>
                  )}
                  <span className={styles.topAuthor} title={item.author}>
                    {item.author}
                  </span>
                </div>
                <div className={styles.topMetric}>
                  <span className={styles.topMetricValue}>{formatNumber(value)}</span>
                  <span className={styles.topMetricUnit}>{activeMeta.unit}</span>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

function RecentActivityCard({ activity }: { activity: DashboardData["activity"] }) {
  return (
    <section className={styles.card} aria-labelledby="dashboard-activity-title">
      <div className={styles.cardHeader}>
        <div className={styles.cardHeading}>
          <h2 id="dashboard-activity-title" className={styles.cardTitle}>
            Hoạt động gần đây
          </h2>
          <p className={styles.cardDesc}>Cập nhật mới nhất theo giờ Việt Nam</p>
        </div>
      </div>

      {activity.length === 0 ? (
        <div className={styles.emptyState}>
          <Activity size={18} aria-hidden="true" />
          <span>Chưa có hoạt động gần đây</span>
        </div>
      ) : (
        <ol className={styles.activityList}>
          {activity.map((entry) => {
            const Icon = getActivityIcon(entry.action);
            return (
              <li key={entry.id} className={styles.activityItem}>
                <span className={styles.activityIcon} aria-hidden="true">
                  <Icon size={14} strokeWidth={1.9} />
                </span>
                <div className={styles.activityBody}>
                  <p className={styles.activityHeadline}>
                    <span className={styles.activityAction}>{entry.action}</span>{" "}
                    <span className={styles.activityTitle}>{entry.title}</span>
                  </p>
                  <div className={styles.activityMeta}>
                    <span className={styles.activityActor}>{entry.actor}</span>
                    <span className={styles.activityDot} aria-hidden="true">
                      •
                    </span>
                    <time dateTime={entry.at} className={styles.activityTime}>
                      {formatActivityTime(entry.at)}
                    </time>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

export function DashboardView({ data, metric, onMetric }: DashboardProps) {
  const kpis = [
    {
      label: "Tác phẩm",
      value: data.totals.artworks,
      icon: Images,
      accent: false,
    },
    {
      label: "Tác giả",
      value: data.totals.authors,
      icon: Users,
      accent: false,
    },
    {
      label: "Bình chọn",
      value: data.totals.votes,
      icon: Heart,
      accent: true,
    },
    {
      label: "Lượt tải",
      value: data.totals.downloads,
      icon: Download,
      accent: false,
    },
  ];

  return (
    <div className={styles.root}>
      <section className={styles.kpiGrid} aria-label="Tổng quan số liệu">
        {kpis.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className={styles.kpiCard}>
              <div className={styles.kpiTop}>
                <span className={styles.kpiLabel}>{item.label}</span>
                <span
                  className={`${styles.kpiIcon} ${item.accent ? styles.kpiIconAccent : ""}`}
                  aria-hidden="true"
                >
                  <Icon size={15} strokeWidth={1.9} />
                </span>
              </div>
              <p className={styles.kpiValue}>{item.value===null ? "—" : formatNumber(item.value)}</p>
            </div>
          );
        })}
      </section>

      <ReviewStatsCard stats={data.reviews} />

      <div className={styles.mainGrid}>
        <TrendChartCard series={data.series} />
        <ThemeDonutCard themes={data.themes} />
      </div>

      <div className={styles.bottomGrid}>
        <TopArtworksCard top={data.top} metric={metric} onMetric={onMetric} />
        <RecentActivityCard activity={data.activity} />
      </div>
    </div>
  );
}
