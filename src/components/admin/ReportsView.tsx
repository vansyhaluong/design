"use client";

import { useId } from "react";
import {
  Award,
  BarChart3,
  CalendarRange,
  CheckCircle2,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
} from "lucide-react";
import type { ExhibitionEvent } from "@/types/database";
import { excelSheets, type ExcelSheet } from "@/lib/reports/sheets";
import styles from "./ReportsView.module.css";

const vnDateFmt = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

function formatVietnamDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return vnDateFmt.format(parsed);
}

export function ReportsView({
  event,
  snapshot,
  busy,
  onDownload,
  sheet,
  onSheetChange,
  previous,
  compare,
  onCompare,
}: {
  event: ExhibitionEvent;
  snapshot: React.ReactNode;
  busy: "xlsx" | "pdf" | null;
  onDownload: (format: "xlsx" | "pdf") => void;
  sheet: ExcelSheet;
  onSheetChange: (sheet: ExcelSheet) => void;
  previous: string | null;
  compare: boolean;
  onCompare: (value: boolean) => void;
}) {
  const xlsxTitleId = useId();
  const xlsxDescId = useId();
  const pdfTitleId = useId();
  const pdfDescId = useId();
  const compareId = useId();

  const startDate = formatVietnamDate(event.starts_at);
  const endDate = formatVietnamDate(event.ends_at);
  const hasSameDay = Boolean(startDate && endDate && startDate === endDate);

  const rawPublishedAt = event.award_results?.publishedAt ?? null;
  const isPublished = Boolean(rawPublishedAt);
  const publishedDate = formatVietnamDate(rawPublishedAt);

  const previousName = previous?.trim() || null;
  const isBusy = busy !== null;
  const isXlsxBusy = busy === "xlsx";
  const isPdfBusy = busy === "pdf";

  const liveMessage = isXlsxBusy
    ? "Đang tạo tệp Excel (.xlsx)..."
    : isPdfBusy
      ? "Đang tạo báo cáo PDF (A4)..."
      : "";

  return (
    <div className={styles.root}>
      <section className={styles.eventBar} aria-label="Sự kiện đang chọn">
        <div className={styles.eventInfo}>
          <span className={styles.eventIcon} aria-hidden="true">
            <CalendarRange size={15} strokeWidth={1.9} />
          </span>
          <div className={styles.eventMeta}>
            <p className={styles.eventName} title={event.name}>
              {event.name}
            </p>
            {(startDate || endDate) && (
              <p className={styles.eventDates}>
                {startDate && endDate ? (
                  hasSameDay ? (
                    <time dateTime={event.starts_at}>{startDate}</time>
                  ) : (
                    <>
                      <time dateTime={event.starts_at}>{startDate}</time>
                      <span aria-hidden="true"> – </span>
                      <time dateTime={event.ends_at}>{endDate}</time>
                    </>
                  )
                ) : startDate ? (
                  <time dateTime={event.starts_at}>{startDate}</time>
                ) : (
                  <time dateTime={event.ends_at}>{endDate}</time>
                )}
                <span className={styles.tzNote}> · giờ Việt Nam</span>
              </p>
            )}
          </div>
        </div>

        <span
          className={`${styles.statusBadge} ${isPublished ? styles.statusPublished : styles.statusPending}`}
        >
          {isPublished ? (
            <CheckCircle2 size={13} strokeWidth={2.1} aria-hidden="true" />
          ) : (
            <Clock size={13} strokeWidth={2.1} aria-hidden="true" />
          )}
          <span>
            {isPublished
              ? publishedDate
                ? `Đã công bố · ${publishedDate}`
                : "Đã công bố kết quả"
              : event.prizes?.length===0 ? "Không trao giải" : "Chưa công bố kết quả"}
          </span>
        </span>
      </section>

      {snapshot}
      <div className={styles.grid}>
        <section
          className={styles.card}
          aria-labelledby={xlsxTitleId}
          aria-describedby={xlsxDescId}
        >
          <div className={styles.cardHeader}>
            <span className={`${styles.cardIcon} ${styles.cardIconAccent}`} aria-hidden="true">
              <FileSpreadsheet size={18} strokeWidth={1.85} />
            </span>
            <div className={styles.cardHeading}>
              <div className={styles.titleRow}>
                <h2 id={xlsxTitleId} className={styles.cardTitle}>
                  Báo cáo Excel
                </h2>
                <span className={styles.formatBadge}>.xlsx</span>
              </div>
              <p id={xlsxDescId} className={styles.cardDesc}>
                Mỗi tệp Excel chỉ chứa một trang dữ liệu
              </p>
            </div>
          </div>

          <div className={styles.cardBody}>
            <div className={styles.sheetGrid} role="radiogroup" aria-label="Chọn trang dữ liệu cần xuất">
              {excelSheets.map(option => (
                <label key={option.id} className={styles.sheetItem}>
                  <input type="radio" className={styles.checkbox} name={xlsxTitleId}
                    value={option.id} checked={sheet.id === option.id}
                    disabled={isBusy} onChange={() => onSheetChange(option)} />
                  <span className={styles.sheetName}>{option.name}</span>
                </label>
              ))}
            </div>
            <p className={styles.sectionLabel} aria-live="polite">{sheet.description}</p>
          </div>

          <div className={styles.cardFooter}>
            <button
              type="button"
              className={`${styles.downloadBtn} ${styles.primaryBtn}`}
              disabled={isBusy}
              aria-busy={isXlsxBusy}
              onClick={() => onDownload("xlsx")}
            >
              {isXlsxBusy ? (
                <Loader2 size={15} strokeWidth={2} className={styles.spinner} aria-hidden="true" />
              ) : (
                <Download size={15} strokeWidth={2} aria-hidden="true" />
              )}
              <span>{isXlsxBusy ? "Đang tạo Excel..." : `Tải Excel · ${sheet.name}`}</span>
            </button>
          </div>
        </section>

        <section
          className={styles.card}
          aria-labelledby={pdfTitleId}
          aria-describedby={pdfDescId}
        >
          <div className={styles.cardHeader}>
            <span className={styles.cardIcon} aria-hidden="true">
              <FileText size={18} strokeWidth={1.85} />
            </span>
            <div className={styles.cardHeading}>
              <div className={styles.titleRow}>
                <h2 id={pdfTitleId} className={styles.cardTitle}>
                  Báo cáo PDF
                </h2>
                <span className={styles.formatBadge}>A4</span>
              </div>
              <p id={pdfDescId} className={styles.cardDesc}>
                Bản tổng hợp khổ A4 trình bày gọn để lưu trữ và in ấn.
              </p>
            </div>
          </div>

          <div className={styles.cardBody}>
            <ul className={styles.featureList} aria-label="Nội dung trong báo cáo PDF">
              <li className={styles.featureItem}>
                <span className={styles.featureIcon} aria-hidden="true">
                  <BarChart3 size={14} strokeWidth={1.9} />
                </span>
                <span>Tổng hợp số liệu kèm biểu đồ</span>
              </li>
              <li className={styles.featureItem}>
                <span className={styles.featureIcon} aria-hidden="true">
                  <Award size={14} strokeWidth={1.9} />
                </span>
                <span>
                  {isPublished ? "Danh sách tác phẩm đạt giải" : event.prizes?.length===0 ? "Không trao giải" : "Chưa công bố giải thưởng"}
                </span>
              </li>
            </ul>

            {previousName && (
              <label className={styles.compareOption} htmlFor={compareId}>
                <input
                  id={compareId}
                  type="checkbox"
                  className={styles.checkbox}
                  checked={compare}
                  disabled={isBusy}
                  onChange={(e) => onCompare(e.target.checked)}
                />
                <span className={styles.compareCopy}>
                  <span className={styles.compareLabel}>So sánh với sự kiện trước</span>
                  <span className={styles.comparePrev} title={previousName}>
                    {previousName}
                  </span>
                </span>
              </label>
            )}
          </div>

          <div className={styles.cardFooter}>
            <button
              type="button"
              className={`${styles.downloadBtn} ${styles.secondaryBtn}`}
              disabled={isBusy}
              aria-busy={isPdfBusy}
              onClick={() => onDownload("pdf")}
            >
              {isPdfBusy ? (
                <Loader2 size={15} strokeWidth={2} className={styles.spinner} aria-hidden="true" />
              ) : (
                <Download size={15} strokeWidth={2} aria-hidden="true" />
              )}
              <span>{isPdfBusy ? "Đang tạo PDF..." : "Tải PDF (A4)"}</span>
            </button>
          </div>
        </section>
      </div>

      <div className={styles.srOnly} role="status" aria-live="polite" aria-atomic="true">
        {liveMessage}
      </div>
    </div>
  );
}
