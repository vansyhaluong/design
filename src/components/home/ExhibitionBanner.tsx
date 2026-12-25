"use client";

import { ArrowUpRight, Pause, Play } from "lucide-react";
import Link from "next/link";
import { submissionLink } from "@/lib/submission-link";
import { useState } from "react";
import styles from "./ExhibitionBanner.module.css";

export function ExhibitionBanner({canSubmit}: {canSubmit:boolean}) {
  const [paused, setPaused] = useState(false);

  return (
    <section className={styles.intro} aria-labelledby="tdc-intro-heading" data-paused={paused}>
      <div className="sr-only">
        <p>Trường Cao đẳng Công nghệ Thủ Đức – Khoa Công nghệ Thông tin</p>
        <h1 id="tdc-intro-heading">Triển lãm đồ họa sinh viên 2026</h1>
      </div>
      <div className={styles.poster} aria-hidden="true" />
      <Link href={canSubmit ? submissionLink() : "/ranking"} prefetch={false} className={styles.submit}>
        {canSubmit ? "Nộp tác phẩm" : "Xem xếp hạng"} <ArrowUpRight size={17} aria-hidden="true" />
      </Link>
      <div className={styles.gallery} aria-hidden="true">
        <div className={styles.geometry} />
        <div className={styles.ribbon} />
        <div className={styles.landscape} />
      </div>
      <button
        type="button"
        className={styles.control}
        aria-label={paused ? "Tiếp tục chuyển ảnh" : "Tạm dừng chuyển ảnh"}
        onClick={() => setPaused(!paused)}
      >
        {paused ? <Play size={15} /> : <Pause size={15} />}
      </button>
    </section>
  );
}
