export interface YouTubeVideoInfo {
  videoId: string;
  canonicalUrl: string;
  title: string;
  description: string;
  channelTitle: string;
  thumbnailUrl: string;
  thumbSmallUrl: string;
  durationSec: number | null;
  privacyStatus: string;
}

const YOUTUBE_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;

export function extractYouTubeVideoId(rawInput: string): string | null {
  const input = rawInput.trim();
  if (!input) return null;

  if (YOUTUBE_ID_REGEX.test(input)) {
    return input;
  }

  try {
    const url = new URL(input.startsWith("http") ? input : `https://${input}`);
    const host = url.hostname.replace(/^www\./i, "").toLowerCase();

    if (host === "youtu.be") {
      const seg = url.pathname.split("/").filter(Boolean)[0];
      return seg && YOUTUBE_ID_REGEX.test(seg) ? seg : null;
    }

    if (
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host === "music.youtube.com" ||
      host === "youtube-nocookie.com"
    ) {
      const vParam = url.searchParams.get("v");
      if (vParam && YOUTUBE_ID_REGEX.test(vParam)) {
        return vParam;
      }

      const segments = url.pathname.split("/").filter(Boolean);
      if (
        segments.length >= 2 &&
        (segments[0] === "shorts" ||
          segments[0] === "embed" ||
          segments[0] === "live" ||
          segments[0] === "v")
      ) {
        return YOUTUBE_ID_REGEX.test(segments[1]) ? segments[1] : null;
      }
    }
  } catch {
    return null;
  }

  return null;
}

export function parseIso8601DurationToSec(iso?: string | null): number | null {
  if (!iso) return null;
  const match = iso.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i);
  if (!match) return null;
  const hours = Number(match[1] ?? 0);
  const minutes = Number(match[2] ?? 0);
  const seconds = Number(match[3] ?? 0);
  const total = hours * 3600 + minutes * 60 + seconds;
  return Number.isFinite(total) && total > 0 ? total : null;
}

export function formatVideoDuration(sec?: number | null): string | null {
  if (!sec || sec <= 0) return null;
  const hours = Math.floor(sec / 3600);
  const minutes = Math.floor((sec % 3600) / 60);
  const seconds = sec % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export async function fetchYouTubeVideoInfo(
  rawUrl: string
): Promise<YouTubeVideoInfo> {
  const videoId = extractYouTubeVideoId(rawUrl);
  if (!videoId) {
    throw new Error(
      "Đường dẫn YouTube không hợp lệ. Vui lòng dán link dạng youtube.com/watch?v=... hoặc youtu.be/..."
    );
  }

  const apiKey = process.env.YOUTUBE_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "Hệ thống chưa cấu hình YOUTUBE_API_KEY trong biến môi trường."
    );
  }

  const endpoint = `https://www.googleapis.com/youtube/v3/videos?part=snippet,status,contentDetails&id=${encodeURIComponent(
    videoId
  )}&key=${encodeURIComponent(apiKey)}`;

  const response = await fetch(endpoint, {
    cache: "no-store",
  });

  if (!response.ok) {
    let reason = "";
    try {
      const errJson = (await response.json()) as {
        error?: { message?: string };
      };
      reason = errJson?.error?.message ?? "";
    } catch {
      // ignore
    }

    if (response.status === 403) {
      throw new Error(
        `YouTube Data API v3 bị từ chối truy cập (403). Hãy kiểm tra đã bật "YouTube Data API v3" cho API Key trên Google Cloud Console. ${reason ? `(${reason})` : ""}`.trim()
      );
    }

    throw new Error(
      `Không thể kết nối YouTube Data API (${response.status})${reason ? `: ${reason}` : "."}`
    );
  }

  const payload = (await response.json()) as {
    items?: Array<{
      id: string;
      snippet?: {
        title?: string;
        description?: string;
        channelTitle?: string;
        thumbnails?: Record<string, { url?: string } | undefined>;
      };
      status?: {
        privacyStatus?: string;
        embeddable?: boolean;
      };
      contentDetails?: {
        duration?: string;
      };
    }>;
  };

  const item = payload.items?.[0];
  if (!item) {
    throw new Error(
      "Không tìm thấy video YouTube này (hoặc video đang đặt ở chế độ Riêng tư)."
    );
  }

  const privacyStatus = item.status?.privacyStatus ?? "public";
  if (privacyStatus === "private") {
    throw new Error(
      "Video đang ở chế độ Riêng tư (Private). Vui lòng đổi sang Công khai (Public) hoặc Không công khai (Unlisted)."
    );
  }

  if (item.status?.embeddable === false) {
    throw new Error(
      "Video này đang tắt quyền nhúng (Embed). Vui lòng bật Cho phép nhúng trong YouTube Studio."
    );
  }

  const thumbs = item.snippet?.thumbnails ?? {};
  const thumbnailUrl =
    thumbs.maxres?.url ||
    thumbs.standard?.url ||
    thumbs.high?.url ||
    thumbs.medium?.url ||
    `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

  const thumbSmallUrl =
    thumbs.high?.url ||
    thumbs.medium?.url ||
    thumbnailUrl;

  return {
    videoId,
    canonicalUrl: `https://www.youtube.com/watch?v=${videoId}`,
    title: item.snippet?.title?.trim() || "Tác phẩm Video",
    description: item.snippet?.description?.trim() || "",
    channelTitle: item.snippet?.channelTitle?.trim() || "",
    thumbnailUrl,
    thumbSmallUrl,
    durationSec: parseIso8601DurationToSec(item.contentDetails?.duration),
    privacyStatus,
  };
}
