"use client";

import Image from "next/image";
import type { GalleryArtwork } from "@/lib/gallery-data";
import styles from "./ExhibitionBanner.module.css";

export interface ExhibitionBannerProps {
  artworks: readonly GalleryArtwork[];
  onSelectArtwork: (id: string) => void;
}

const LANDSCAPE_SRC = "/images/footer-graphic-landscape.jpg";
const LANDSCAPE_WIDTH = 1344;
const LANDSCAPE_HEIGHT = 756;

const LANDSCAPE_SIZES = "(min-width: 720px) 66vw, 112vw";
const PRINT_IMAGE_SIZES =
  "(min-width: 1440px) 200px, (min-width: 720px) 16vw, 32vw";

export function ExhibitionBanner({
  artworks,
  onSelectArtwork,
}: ExhibitionBannerProps) {
  const hasArtworks = artworks.length > 0;

  return (
    <section className={styles.intro} aria-labelledby="tdc-intro-heading">
      <Image
        className={styles.landscape}
        src={LANDSCAPE_SRC}
        alt=""
        aria-hidden="true"
        width={LANDSCAPE_WIDTH}
        height={LANDSCAPE_HEIGHT}
        loading="eager"
        decoding="async"
        sizes={LANDSCAPE_SIZES}
      />

      <div className={styles.content}>
        <h1 id="tdc-intro-heading" className={`brand-title ${styles.title}`}>
          <span className={styles.lead}>Triển lãm</span>{" "}
          <span className={styles.sub}>sáng tạo sinh viên</span>{" "}
          <span className={styles.year}>2026</span>
        </h1>

        <p className={styles.copy}>
          Khám phá và bình chọn cho các đồ&nbsp;án thiết kế đồ họa của sinh viên
          TDC.
        </p>
      </div>

      <div
        className={`${styles.stage} ${hasArtworks ? "" : styles.stageEmpty}`}
      >
        {hasArtworks && (
          <div
            className={styles.prints}
            data-count={artworks.length}
            role="group"
            aria-label="Tác phẩm sinh viên"
          >
            {artworks.map((art) => {
              const label = art.studentName
                ? `Xem tác phẩm ${art.title} của ${art.studentName}`
                : `Xem tác phẩm ${art.title}`;

              return (
                <button
                  key={art.id}
                  type="button"
                  className={styles.print}
                  aria-label={label}
                  onClick={() => onSelectArtwork(art.id)}
                >
                  <span className={styles.media}>
                    <Image
                      className={styles.image}
                      src={art.imageUrl}
                      alt=""
                      fill
                      sizes={PRINT_IMAGE_SIZES}
                    />
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
