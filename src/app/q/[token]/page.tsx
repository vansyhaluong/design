import { isOnDisplay } from "@/lib/events";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Clock, QrCode } from "lucide-react";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

interface QrPageProps {
  params: Promise<{ token: string }>;
}

async function QrResolver({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const decodedToken = decodeURIComponent(token || "").trim();

  if (!decodedToken) {
    return (
      <QrStatusCard
        title="Mã QR không hợp lệ"
        description="Đường dẫn QR không chứa mã định danh tác phẩm."
      />
    );
  }

  const admin = createSupabaseAdminClient();
  const { data } = await admin
    .from("artworks")
    .select("slug, title, status, author_name, project_kind:project->>kind, event_id, events(is_published, starts_at)")
    .eq("qr_token", decodedToken)
    .maybeSingle();

  if (!data) {
    return (
      <QrStatusCard
        title="Không tìm thấy tác phẩm"
        description="Mã QR này không tồn tại hoặc tác phẩm đã bị gỡ khỏi triển lãm."
      />
    );
  }

  const event = Array.isArray(data.events) ? data.events[0] : data.events;
  if (data.event_id && !isOnDisplay(event)) {
    return <QrStatusCard title="Chưa mở trưng bày" description="Vui lòng quay lại khi triển lãm khai mạc." pending />;
  }
  if (data.status === "PUBLISHED") {
    redirect(`/artwork/${encodeURIComponent(data.slug)}`);
  }

  return (
    <QrStatusCard
      title={data.project_kind ? "Dự án chưa được công bố" : "Tác phẩm đang chờ duyệt"}
      description={`"${data.title}" (${data.author_name}) hiện chưa được Ban tổ chức duyệt hiển thị công khai. Vui lòng quay lại sau.`}
      pending
    />
  );
}

function QrStatusCard({
  title,
  description,
  pending = false,
}: {
  title: string;
  description: string;
  pending?: boolean;
}) {
  return (
    <div className="gallery-surface flex min-h-screen items-center justify-center bg-[#faf9fb] p-5 text-[#0d0c22]">
      <div className="w-full max-w-[440px] rounded-[24px] border border-[#e7e7e9] bg-white p-8 text-center shadow-sm">
        <div
          className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl ${
            pending ? "bg-amber-50 text-amber-600" : "bg-[#f3f3f6] text-[#524b63]"
          }`}
        >
          {pending ? (
            <Clock className="h-6 w-6" />
          ) : (
            <QrCode className="h-6 w-6" />
          )}
        </div>
        <h1 className="mt-4 text-[20px] font-bold tracking-[-0.02em] text-[#0d0c22]">
          {title}
        </h1>
        <p className="mt-2 text-[14px] leading-relaxed text-[#6e6d7a]">
          {description}
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex h-10 items-center gap-1.5 rounded-full bg-[#0d0c22] px-5 text-[13px] font-semibold text-white transition-colors hover:bg-[#3a3546]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Về trang Triển lãm</span>
        </Link>
      </div>
    </div>
  );
}

export default function QrRedirectPage({ params }: QrPageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-white text-[14px] text-[#6e6d7a]">
          Đang mở tác phẩm từ mã QR...
        </div>
      }
    >
      <QrResolver params={params} />
    </Suspense>
  );
}
