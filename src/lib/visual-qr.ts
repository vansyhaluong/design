import QRCode from "qrcode";

export type QrRenderMode = "visual" | "standard";
export type QrDotShape = "square" | "circle";

export interface VisualQrOptions {
  size?: number;
  zoom?: number; // 1.0 to 2.2
  offsetX?: number; // -50 to 50 (%)
  offsetY?: number; // -50 to 50 (%)
  brightness?: number; // 0.6 to 1.5
  contrast?: number; // 0.6 to 1.6
  saturation?: number; // 0 to 1.8
  dotScale?: number; // 0.30 to 0.54 (higher = easier scan, smaller = clearer image)
  dotShape?: QrDotShape;
}

export const DEFAULT_VISUAL_QR_OPTIONS: Required<VisualQrOptions> = {
  size: 760,
  zoom: 1.0,
  offsetX: 0,
  offsetY: 0,
  brightness: 1.05,
  contrast: 1.05,
  saturation: 1.08,
  dotScale: 0.38,
  dotShape: "square",
};

// Standard ISO/IEC 18004 alignment pattern centers for QR versions 2..12
const ALIGNMENT_CENTERS: Record<number, number[]> = {
  2: [6, 18],
  3: [6, 22],
  4: [6, 26],
  5: [6, 30],
  6: [6, 34],
  7: [6, 22, 38],
  8: [6, 24, 42],
  9: [6, 26, 46],
  10: [6, 28, 50],
  11: [6, 30, 54],
  12: [6, 32, 58],
};

function isStructuralModule(row: number, col: number, size: number): boolean {
  // 3 Finder patterns + 1-module white separator
  if (row <= 7 && col <= 7) return true;
  if (row <= 7 && col >= size - 8) return true;
  if (row >= size - 8 && col <= 7) return true;

  // Timing patterns
  if (row === 6 || col === 6) return true;

  // Fixed dark module
  if (row === size - 8 && col === 8) return true;

  // Alignment patterns (5x5 around each valid center)
  const version = Math.round((size - 17) / 4);
  const centers = ALIGNMENT_CENTERS[version];
  if (centers) {
    for (const r of centers) {
      for (const c of centers) {
        const overlapsTopLeft = r <= 8 && c <= 8;
        const overlapsTopRight = r <= 8 && c >= size - 9;
        const overlapsBottomLeft = r >= size - 9 && c <= 8;
        if (overlapsTopLeft || overlapsTopRight || overlapsBottomLeft) {
          continue;
        }
        if (Math.abs(row - r) <= 2 && Math.abs(col - c) <= 2) {
          return true;
        }
      }
    }
  }

  return false;
}

function toSameOriginImageUrl(imageUrl: string): string {
  const trimmed = imageUrl.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("/") || trimmed.startsWith("data:")) {
    return trimmed;
  }
  return `/_next/image?url=${encodeURIComponent(trimmed)}&w=640&q=85`;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to load artwork image"));
    img.src = src;
  });
}

export async function generateStandardQrDataUrl(
  targetUrl: string,
  size = 760
): Promise<string> {
  return QRCode.toDataURL(targetUrl, {
    width: size,
    margin: 2,
    errorCorrectionLevel: "Q",
    color: {
      dark: "#0d0c22",
      light: "#ffffff",
    },
  });
}

export async function generateVisualQrDataUrl(
  targetUrl: string,
  imageUrl?: string | null,
  options?: VisualQrOptions
): Promise<string> {
  const cfg = { ...DEFAULT_VISUAL_QR_OPTIONS, ...options };

  if (!imageUrl || typeof document === "undefined") {
    return generateStandardQrDataUrl(targetUrl, cfg.size);
  }

  let img: HTMLImageElement;
  try {
    img = await loadImageElement(toSameOriginImageUrl(imageUrl));
  } catch {
    return generateStandardQrDataUrl(targetUrl, cfg.size);
  }

  const qr = QRCode.create(targetUrl, { errorCorrectionLevel: "Q" });
  const moduleCount = qr.modules.size;
  const quietModules = 2.5;
  const totalModules = moduleCount + quietModules * 2;
  const canvasSize = cfg.size;
  const cellSize = canvasSize / totalModules;
  const qrOrigin = quietModules * cellSize;
  const qrInnerSize = moduleCount * cellSize;

  const canvas = document.createElement("canvas");
  canvas.width = canvasSize;
  canvas.height = canvasSize;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return generateStandardQrDataUrl(targetUrl, cfg.size);
  }

  // 1. Crisp white outer frame (quiet zone)
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvasSize, canvasSize);

  // 2. Draw student's artwork image clipped cleanly inside the QR matrix area
  ctx.save();
  ctx.beginPath();
  ctx.rect(qrOrigin, qrOrigin, qrInnerSize, qrInnerSize);
  ctx.clip();

  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  let drawW = qrInnerSize;
  let drawH = qrInnerSize;
  if (imgRatio > 1) {
    drawH = qrInnerSize * cfg.zoom;
    drawW = drawH * imgRatio;
  } else {
    drawW = qrInnerSize * cfg.zoom;
    drawH = drawW / imgRatio;
  }

  const extraX = (drawW - qrInnerSize) / 2;
  const extraY = (drawH - qrInnerSize) / 2;
  const shiftX = (cfg.offsetX / 100) * qrInnerSize * 0.45;
  const shiftY = (cfg.offsetY / 100) * qrInnerSize * 0.45;
  const drawX = qrOrigin - extraX + shiftX;
  const drawY = qrOrigin - extraY + shiftY;

  ctx.filter = `brightness(${cfg.brightness}) contrast(${cfg.contrast}) saturate(${cfg.saturation})`;
  ctx.drawImage(img, drawX, drawY, drawW, drawH);
  ctx.filter = "none";
  ctx.restore();

  // 3. Draw QR structural markers (100% solid) + micro-dot data modules
  const dotSize = Math.max(2, cellSize * cfg.dotScale);
  const dotOffset = (cellSize - dotSize) / 2;

  for (let row = 0; row < moduleCount; row++) {
    for (let col = 0; col < moduleCount; col++) {
      const isDark = Boolean(qr.modules.get(row, col));
      const x = qrOrigin + col * cellSize;
      const y = qrOrigin + row * cellSize;

      if (isStructuralModule(row, col, moduleCount)) {
        // Full crisp module for Finder, Timing & Alignment patterns
        ctx.fillStyle = isDark ? "#0d0c22" : "#ffffff";
        ctx.fillRect(
          Math.floor(x),
          Math.floor(y),
          Math.ceil(cellSize + 0.5),
          Math.ceil(cellSize + 0.5)
        );
      } else {
        // Center micro-dot so the student's artwork shines clearly underneath
        const dx = x + dotOffset;
        const dy = y + dotOffset;
        ctx.fillStyle = isDark ? "#0d0c22" : "#ffffff";

        if (cfg.dotShape === "circle") {
          ctx.beginPath();
          ctx.arc(x + cellSize / 2, y + cellSize / 2, dotSize / 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(dx, dy, dotSize, dotSize);
        }
      }
    }
  }

  return canvas.toDataURL("image/png");
}
