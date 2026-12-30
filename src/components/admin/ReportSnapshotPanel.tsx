"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Clock,
  History,
  Loader2,
  Lock,
  LockOpen,
  X,
} from "lucide-react";
import type { SnapshotStatus } from "@/lib/reports/snapshot-types";
import styles from "./ReportSnapshotPanel.module.css";

const MAX_REASON_LENGTH = 500;
const GENERIC_FAILURE_MESSAGE = "Không thể thực hiện thao tác. Vui lòng thử lại.";

const vnDateTimeFmt = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

const vnNumberFmt = new Intl.NumberFormat("vi-VN");

function formatVietnamDateTime(value: string | null | undefined): string | null {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return vnDateTimeFmt.format(parsed);
}

function formatTotal(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";
  return vnNumberFmt.format(value);
}

export function ReportSnapshotPanel({
  status,
  busy,
  onConfirm,
  onDownload,
  eventName,
}: {
  status: SnapshotStatus;
  busy: boolean;
  onConfirm: (reason?: string) => Promise<boolean>;
  onDownload: (version:number) => void;
  eventName: string;
}) {
  const titleId = useId();
  const blockerId = useId();
  const historyPanelId = useId();
  const modalTitleId = useId();
  const modalDescId = useId();
  const reasonId = useId();
  const reasonHintId = useId();
  const reasonErrorId = useId();

  const [historyOpen, setHistoryOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"finalize" | "reopen" | null>(null);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const reasonRef = useRef<HTMLTextAreaElement>(null);
  const cancelBtnRef = useRef<HTMLButtonElement>(null);
  const triggerBtnRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);
  const pointerDownOnBackdropRef = useRef(false);

  const blockerText = status.blocker?.trim() || null;
  const latestEntry = status.history[0] ?? null;
  const latestAtFormatted = latestEntry ? formatVietnamDateTime(latestEntry.at) : null;
  const isWorking = busy || submitting;
  const isActionDisabled = Boolean(blockerText) || isWorking;

  const isModalOpen = modalMode !== null;
  const isReopenModal = modalMode === "reopen";
  const trimmedReason = reason.trim();
  const trimmedLength = trimmedReason.length;
  const isReasonInvalid = isReopenModal && (trimmedLength < 1 || trimmedLength > MAX_REASON_LENGTH);
  const isConfirmDisabled = isWorking || Boolean(blockerText) || isReasonInvalid;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isModalOpen) {
      wasOpenRef.current = true;
      if (!dialog.open) {
        dialog.showModal();
      }
      if (isReopenModal) {
        reasonRef.current?.focus();
      } else {
        cancelBtnRef.current?.focus();
      }
    } else if (wasOpenRef.current) {
      wasOpenRef.current = false;
      if (dialog.open) {
        dialog.close();
      }
      const trigger = triggerBtnRef.current;
      if (trigger && trigger.isConnected && !trigger.disabled) {
        trigger.focus();
      }
    }
  }, [isModalOpen, isReopenModal]);

  useEffect(() => {
    const dialog = dialogRef.current;
    return () => {
      if (dialog?.open) {
        dialog.close();
      }
    };
  }, []);

  function openModal() {
    if (isActionDisabled) return;
    setReason("");
    setReasonError(null);
    setSubmitError(null);
    setModalMode(status.active ? "reopen" : "finalize");
  }

  function closeModal() {
    if (isWorking) return;
    setModalMode(null);
    setReason("");
    setReasonError(null);
    setSubmitError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isWorking || Boolean(blockerText) || !modalMode) return;

    if (modalMode === "reopen") {
      if (trimmedLength < 1 || trimmedLength > MAX_REASON_LENGTH) {
        setReasonError(`Vui lòng nhập lý do mở chốt từ 1 đến ${MAX_REASON_LENGTH} ký tự.`);
        reasonRef.current?.focus();
        return;
      }
    }

    setReasonError(null);
    setSubmitError(null);
    setSubmitting(true);

    let succeeded = false;
    try {
      succeeded =
        modalMode === "reopen" ? await onConfirm(trimmedReason) : await onConfirm();
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : GENERIC_FAILURE_MESSAGE);
      return;
    } finally {
      setSubmitting(false);
    }

    if (succeeded) {
      setModalMode(null);
      setReason("");
      setReasonError(null);
      setSubmitError(null);
    } else {
      setSubmitError(GENERIC_FAILURE_MESSAGE);
    }
  }

  const totalItems = [
    { key: "artworks", label: "Tác phẩm", value: status.totals.artworks },
    { key: "authors", label: "Tác giả", value: status.totals.authors },
    { key: "votes", label: "Lượt bình chọn", value: status.totals.votes },
    { key: "downloads", label: "Lượt tải", value: status.totals.downloads },
  ];

  const reasonDescribedBy = reasonError ? `${reasonHintId} ${reasonErrorId}` : reasonHintId;

  return (
    <section className={styles.root} aria-labelledby={titleId}>
      <div className={styles.summaryRow}>
        <div className={styles.summaryInfo}>
          <span
            className={`${styles.statusIcon} ${status.active ? styles.statusIconActive : ""}`}
            aria-hidden="true"
          >
            {status.active ? (
              <CheckCircle2 size={15} strokeWidth={2} />
            ) : (
              <Clock size={15} strokeWidth={1.9} />
            )}
          </span>

          <div className={styles.summaryCopy}>
            <div className={styles.statusLine}>
              <h2 id={titleId} className={styles.heading}>
                Chốt số liệu báo cáo
              </h2>
              <span
                className={`${styles.statusBadge} ${status.active ? styles.badgeActive : styles.badgeOpen}`}
              >
                {status.active ? `Đã chốt · v${status.version}` : "Chưa chốt"}
              </span>
            </div>

            {status.active && latestEntry ? (
              <p className={styles.metaText}>
                Bởi <span className={styles.actorName}>{latestEntry.by}</span>
                {latestAtFormatted ? (
                  <>
                    {" · "}
                    <time dateTime={latestEntry.at}>{latestAtFormatted}</time>
                    <span className={styles.tzNote}> · giờ Việt Nam</span>
                  </>
                ) : null}
              </p>
            ) : (
              <p className={styles.metaText}>
                {status.version > 0
                  ? `Đã mở chốt phiên bản ${status.version} · Báo cáo hiện tại là bản tạm thời`
                  : "Các tệp tải xuống là báo cáo tạm thời"}
              </p>
            )}
          </div>
        </div>

        <button
          ref={triggerBtnRef}
          type="button"
          className={`${styles.actionBtn} ${status.active ? styles.secondaryBtn : styles.primaryBtn}`}
          disabled={isActionDisabled}
          aria-busy={isWorking}
          aria-describedby={blockerText ? blockerId : undefined}
          onClick={openModal}
        >
          {isWorking ? (
            <Loader2 size={14} strokeWidth={2} className={styles.spinner} aria-hidden="true" />
          ) : status.active ? (
            <LockOpen size={14} strokeWidth={2} aria-hidden="true" />
          ) : (
            <Lock size={14} strokeWidth={2} aria-hidden="true" />
          )}
          <span>{status.active ? "Mở chốt" : "Chốt số liệu"}</span>
        </button>
      </div>

      {blockerText && (
        <div id={blockerId} className={styles.blockerNotice} role="status">
          <AlertCircle size={14} strokeWidth={2} className={styles.blockerIcon} aria-hidden="true" />
          <span>{blockerText}</span>
        </div>
      )}

      <div className={styles.historySection}>
        <button
          type="button"
          className={styles.historyToggle}
          aria-expanded={historyOpen}
          aria-controls={historyPanelId}
          onClick={() => setHistoryOpen((prev) => !prev)}
        >
          <span className={styles.historyToggleLabel}>
            <History size={14} strokeWidth={1.9} aria-hidden="true" />
            <span>Lịch sử chốt số liệu</span>
            <span className={styles.historyCount}>{status.history.length}</span>
          </span>
          <ChevronDown
            size={15}
            strokeWidth={2}
            className={`${styles.chevron} ${historyOpen ? styles.chevronOpen : ""}`}
            aria-hidden="true"
          />
        </button>

        {historyOpen && (
          <div id={historyPanelId} className={styles.historyPanel}>
            {status.history.length === 0 ? (
              <p className={styles.historyEmpty}>Chưa có lịch sử chốt số liệu.</p>
            ) : (
              <ol className={styles.historyList} aria-label="Các phiên bản chốt số liệu">
                {status.history.map((entry, index) => {
                  const finalizedAt = formatVietnamDateTime(entry.at);
                  const reopenedAt = formatVietnamDateTime(entry.reopenedAt);
                  const isCurrent = status.active && index === 0;
                  const wasReopened = Boolean(entry.reopenedBy || entry.reopenedAt);
                  const entryReason = entry.reason?.trim() || null;

                  return (
                    <li
                      key={`${entry.version}-${entry.at}-${index}`}
                      className={styles.historyItem}
                    >
                      <div className={styles.historyHead}>
                        <span className={styles.versionTag}>Phiên bản {entry.version}</span>
                        {isCurrent && <span className={styles.currentTag}>Hiện hành</span>}
                        {wasReopened && <span className={styles.reopenedTag}>Đã mở chốt</span>}
                        <button type="button" className="cursor-pointer text-xs underline underline-offset-4"
                          disabled={isWorking} onClick={()=>onDownload(entry.version)}>
                          Tải PDF phiên bản {entry.version}
                        </button>
                      </div>

                      <p className={styles.historyEntryLine}>
                        Chốt bởi <span className={styles.actorName}>{entry.by}</span>
                        {finalizedAt ? (
                          <>
                            {" · "}
                            <time dateTime={entry.at}>{finalizedAt}</time>
                          </>
                        ) : null}
                      </p>

                      {wasReopened && (
                        <p className={styles.historyEntryLine}>
                          Mở chốt bởi{" "}
                          <span className={styles.actorName}>{entry.reopenedBy ?? "—"}</span>
                          {reopenedAt && entry.reopenedAt ? (
                            <>
                              {" · "}
                              <time dateTime={entry.reopenedAt}>{reopenedAt}</time>
                            </>
                          ) : null}
                        </p>
                      )}

                      {entryReason && (
                        <p className={styles.historyReason}>
                          <span className={styles.reasonLabel}>Lý do: </span>
                          {entryReason}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        )}
      </div>

      <dialog
        ref={dialogRef}
        className={styles.dialog}
        aria-labelledby={modalTitleId}
        aria-describedby={modalDescId}
        onCancel={(event) => {
          event.preventDefault();
          closeModal();
        }}
        onPointerDown={(event) => {
          pointerDownOnBackdropRef.current = event.target === dialogRef.current;
        }}
        onClick={(event) => {
          if (event.target === dialogRef.current && pointerDownOnBackdropRef.current) {
            closeModal();
          }
          pointerDownOnBackdropRef.current = false;
        }}
      >
        {modalMode && (
          <form className={styles.modalCard} onSubmit={handleSubmit} noValidate>
            <div className={styles.modalHeader}>
              <div className={styles.modalTitleWrap}>
                <span
                  className={`${styles.modalIcon} ${isReopenModal ? styles.modalIconReopen : ""}`}
                  aria-hidden="true"
                >
                  {isReopenModal ? (
                    <LockOpen size={17} strokeWidth={1.9} />
                  ) : (
                    <Lock size={17} strokeWidth={1.9} />
                  )}
                </span>
                <div>
                  <h3 id={modalTitleId} className={styles.modalTitle}>
                    {isReopenModal ? "Xác nhận mở chốt số liệu" : "Xác nhận chốt số liệu"}
                  </h3>
                  <p className={styles.modalSubtitle}>
                    {eventName}{isReopenModal ? ` · v${status.version}` : ""}
                  </p>
                </div>
              </div>

              <button
                type="button"
                className={styles.closeBtn}
                onClick={closeModal}
                disabled={isWorking}
                aria-label="Đóng hộp thoại"
              >
                <X size={16} strokeWidth={2} aria-hidden="true" />
              </button>
            </div>

            <div className={styles.modalBody}>
              <dl className={styles.totalsGrid} aria-label="Tổng hợp số liệu sự kiện">
                {totalItems.map((item) => (
                  <div key={item.key} className={styles.totalItem}>
                    <dt className={styles.totalLabel}>{item.label}</dt>
                    <dd className={styles.totalValue}>{formatTotal(item.value)}</dd>
                  </div>
                ))}
              </dl>

              <div
                id={modalDescId}
                className={`${styles.consequencesBox} ${isReopenModal ? styles.consequencesBoxReopen : ""}`}
              >
                <p className={styles.consequencesTitle}>Lưu ý khi thực hiện</p>
                {isReopenModal ? (
                  <ul className={styles.consequencesList}>
                    <li>Số liệu sẽ chuyển về trạng thái chưa chốt để có thể chốt phiên bản mới.</li>
                    <li>Người thực hiện, thời điểm và lý do mở chốt sẽ được ghi vào lịch sử.</li>
                  </ul>
                ) : (
                  <ul className={styles.consequencesList}>
                    <li>Số liệu trên sẽ được khóa làm phiên bản báo cáo cố định của sự kiện.</li>
                    <li>Thay đổi sau thời điểm này cần mở chốt kèm lý do trước khi chốt lại.</li>
                  </ul>
                )}
              </div>

              {isReopenModal && (
                <div className={styles.fieldGroup}>
                  <div className={styles.fieldHeader}>
                    <label htmlFor={reasonId} className={styles.fieldLabel}>
                      Lý do mở chốt{" "}
                      <span className={styles.requiredMark} aria-hidden="true">
                        *
                      </span>
                    </label>
                    <span id={reasonHintId} className={styles.charCounter}>
                      {trimmedLength}/{MAX_REASON_LENGTH}
                    </span>
                  </div>

                  <textarea
                    ref={reasonRef}
                    id={reasonId}
                    className={`${styles.textarea} ${reasonError ? styles.textareaInvalid : ""}`}
                    value={reason}
                    maxLength={MAX_REASON_LENGTH}
                    required
                    disabled={isWorking}
                    aria-invalid={Boolean(reasonError) || undefined}
                    aria-describedby={reasonDescribedBy}
                    placeholder="Nhập lý do cần mở chốt số liệu (1–500 ký tự)..."
                    onChange={(event) => {
                      setReason(event.target.value);
                      if (reasonError) setReasonError(null);
                      if (submitError) setSubmitError(null);
                    }}
                  />

                  {reasonError && (
                    <p id={reasonErrorId} className={styles.fieldError} role="alert">
                      {reasonError}
                    </p>
                  )}
                </div>
              )}

              {blockerText && (
                <div className={styles.modalBlocker} role="status">
                  <AlertCircle
                    size={14}
                    strokeWidth={2}
                    className={styles.alertIcon}
                    aria-hidden="true"
                  />
                  <span>{blockerText}</span>
                </div>
              )}

              {submitError && (
                <div className={styles.submitError} role="alert">
                  <AlertCircle
                    size={15}
                    strokeWidth={2}
                    className={styles.alertIcon}
                    aria-hidden="true"
                  />
                  <span>{submitError}</span>
                </div>
              )}
            </div>

            <div className={styles.modalFooter}>
              <button
                ref={cancelBtnRef}
                type="button"
                className={`${styles.modalBtn} ${styles.cancelBtn}`}
                onClick={closeModal}
                disabled={isWorking}
              >
                Hủy
              </button>
              <button
                type="submit"
                className={`${styles.modalBtn} ${styles.primaryBtn}`}
                disabled={isConfirmDisabled}
                aria-busy={isWorking}
              >
                {isWorking && (
                  <Loader2
                    size={14}
                    strokeWidth={2}
                    className={styles.spinner}
                    aria-hidden="true"
                  />
                )}
                <span>
                  {isWorking
                    ? "Đang xử lý..."
                    : isReopenModal
                      ? "Xác nhận mở chốt"
                      : "Xác nhận chốt số liệu"}
                </span>
              </button>
            </div>
          </form>
        )}
      </dialog>
    </section>
  );
}
