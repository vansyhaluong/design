"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChevronRight, History, Info, Users, X } from "lucide-react";
import type { ReviewerStats, ReviewStats } from "@/lib/review-stats-types";
import styles from "./ReviewStatsCard.module.css";

const numbers = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });
function count(value: number | null) {
  return value === null ? "—" : numbers.format(value);
}

function Reviewer({ reviewer }: { reviewer: ReviewerStats }) {
  const name = reviewer.name.trim() || "Chưa rõ người duyệt";
  const parts = name.split(/\s+/);
  const initials = [parts[0], ...(parts.length > 1 ? parts.slice(-1) : [])]
    .map(part => part[0]).join("").toUpperCase();
  return (
    <div className={styles.person}>
      <span aria-hidden="true" className={styles.avatar} data-role={reviewer.role}>{initials}</span>
      <span>
        {name}
        <small>{reviewer.role === "ADMIN" ? "Quản trị viên" : reviewer.role === "TEACHER" ? "Giáo viên" : "Chưa ghi nhận vai trò"}</small>
      </span>
    </div>
  );
}

function ReviewDetails({ stats, close }: { stats: ReviewStats; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const title = useId();
  useEffect(() => {
    const dialog = ref.current!;
    const overflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      dialog.close();
      document.body.style.overflow = overflow;
    };
  }, []);

  return (
    <dialog ref={ref} className={styles.dialog} aria-labelledby={title}
      onCancel={e => { e.preventDefault(); close(); }}
      onClick={e => { if (e.target === e.currentTarget) close(); }}>
      <div className={styles.panel}>
        <header className={styles.modalHeader}>
          <div>
            <h3 id={title}>Thống kê theo người xét duyệt</h3>
            <p>Vai trò tại thời điểm xử lý tác phẩm</p>
          </div>
          <button type="button" aria-label="Đóng" onClick={close}><X size={18}/></button>
        </header>
        <div className={styles.scroll}>
          {stats.reviewers.length ? (
            <table className={styles.table}>
              <thead><tr>
                <th scope="col">Người xét duyệt</th>
                <th scope="col">Duyệt</th>
                <th scope="col">Từ chối</th>
                <th scope="col">Tổng</th>
              </tr></thead>
              <tbody>
                {stats.reviewers.map((person, i) => (
                  <tr key={i}>
                    <th scope="row"><Reviewer reviewer={person}/></th>
                    <td>{count(stats.approvals === null ? null : person.approvals)}</td>
                    <td>{count(stats.rejections === null ? null : person.rejections)}</td>
                    <td>{count(person.approvals + person.rejections)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr>
                <th scope="row">Tổng · {count(stats.reviewerCount)} người</th>
                <td>{count(stats.approvals)}</td>
                <td>{count(stats.rejections)}</td>
                <td>{count((stats.approvals ?? 0) + (stats.rejections ?? 0))}</td>
              </tr></tfoot>
            </table>
          ) : (
            <div className={styles.empty}>
              <Users size={22} aria-hidden="true"/>
              <p>{stats.partial ? "Chưa có lịch sử để xác định người xét duyệt" : "Chưa có lượt xét duyệt trong khoảng thời gian này"}</p>
            </div>
          )}
        </div>
        <footer className={styles.note}>
          <Info size={14} aria-hidden="true"/>
          <span>{stats.partial ? "Chỉ tính lượt đã ghi nhận. Dấu — biểu thị thiếu dữ liệu." : "Mỗi lần duyệt hoặc từ chối được tính là một lượt xử lý."}</span>
        </footer>
      </div>
    </dialog>
  );
}

export function ReviewStatsCard({ stats }: { stats: ReviewStats }) {
  const [open, setOpen] = useState(false);
  const heading = useId();
  const statuses = [
    { label: "Đã duyệt", value: stats.approved, color: "var(--donut-4)" },
    { label: "Chờ duyệt", value: stats.pending, color: "var(--donut-5)" },
    { label: "Từ chối", value: stats.rejected, color: "var(--accent)" },
    { label: "Đã ẩn", value: stats.hidden, color: "var(--donut-6)" },
  ];
  const activities = [
    { label: "Lượt duyệt", value: stats.approvals },
    { label: "Lượt từ chối", value: stats.rejections },
    { label: "Lượt nộp lại", value: stats.resubmissions },
    { label: "Bài từng bị từ chối", value: stats.everRejected },
    { label: "Bài đã nộp lại", value: stats.resubmitted },
    { label: "Duyệt sau khi nộp lại", value: stats.approvedAfterResubmission },
  ];
  const missing = activities.every(item => item.value === null);
  return (
    <section className={styles.card} aria-labelledby={heading}>
      <header className={styles.header}>
        <h2 id={heading}>Xét duyệt tác phẩm</h2>
        <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}>
          Xem chi tiết <ChevronRight size={15} aria-hidden="true"/>
        </button>
      </header>
      <div className={styles.body}>
        <div className={styles.distribution}>
          <div className={styles.summary}>
            <strong>{count(stats.total)}</strong> bài đã nộp
            <span title="Số bài đã duyệt chia cho tổng số bài đã duyệt và bị từ chối">
              Tỷ lệ duyệt <b>{stats.rate === null ? "—" : count(stats.rate) + "%"}</b>
            </span>
          </div>
          <div className={styles.bar} aria-hidden="true">
            {statuses.filter(s => s.value > 0).map(s => (
              <span key={s.label} style={{ flex: s.value, background: s.color }}/>
            ))}
          </div>
          <dl className={styles.legend}>
            {statuses.map(s => <div key={s.label}>
              <dt><span style={{ background: s.color }}/>{s.label}</dt>
              <dd>{count(s.value)}</dd>
            </div>)}
          </dl>
        </div>
        {missing ? (
          <div className={styles.unavailable}>
            <History aria-hidden="true" size={18}/>
            <div><strong>Chưa đủ lịch sử xét duyệt</strong>
              <p>Có số bài theo trạng thái, chưa có dữ liệu về từng lượt duyệt, từ chối và nộp lại.</p>
            </div>
          </div>
        ) : (
          <dl className={styles.metrics}>
            {activities.map(item => <div key={item.label}>
              <dt>{item.label}</dt><dd>{count(item.value)}</dd>
            </div>)}
          </dl>
        )}
      </div>
      {stats.partial && !missing && (
        <p className={styles.note}><Info size={14} aria-hidden="true"/>Chỉ tính các lượt đã ghi nhận. Dấu — biểu thị thiếu dữ liệu.</p>
      )}
      {open && <ReviewDetails stats={stats} close={() => setOpen(false)}/>}
    </section>
  );
}
