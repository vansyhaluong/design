import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { fetchYouTubeVideoInfo } from "@/lib/youtube";

export async function POST(request: Request) {
  try {
    await requireUser({ throwError: true });
  } catch {
    return NextResponse.json(
      { error: "Vui lòng đăng nhập để kiểm tra liên kết YouTube." },
      { status: 401 }
    );
  }

  try {
    const body = (await request.json()) as { url?: string };
    const url = String(body.url ?? "").trim();
    if (!url) {
      return NextResponse.json(
        { error: "Vui lòng nhập đường dẫn video YouTube." },
        { status: 400 }
      );
    }

    const video = await fetchYouTubeVideoInfo(url);
    return NextResponse.json({ video });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Không thể lấy thông tin video từ YouTube.",
      },
      { status: 400 }
    );
  }
}
