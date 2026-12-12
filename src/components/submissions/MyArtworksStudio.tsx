"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type FormEvent,
} from "react";
import Link from "next/link";
import Image from "next/image";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Heart,
  ImagePlus,
  Images,
  Loader2,
  Lock,
  MapPin,
  Pencil,
  Play,
  Plus,
  QrCode,
  Trash2,
  Trophy,
  UploadCloud,
  Video,
  X,
  XCircle,
} from "lucide-react";
import { ArtworkQrModal } from "@/components/shared/ArtworkQrModal";
import { MAX_COLLECTION_IMAGES } from "@/lib/artwork-collection-limits";
import { formatEventTimeRange, getEventPhase } from "@/lib/events";
import { useClientNow } from "@/hooks/useClientNow";
import type {
  AdminArtworkRecord,
  ArtworkMediaType,
  AuthUser,
  Course,
  ExhibitionEvent,
} from "@/types/database";

interface MyArtworksStudioProps {
  user: AuthUser;
  initialArtworks: AdminArtworkRecord[];
  initialEvents: ExhibitionEvent[];
  initialCourses: Course[];
}

interface SubmissionFormState {
  event_id: string;
  title: string;
  author_name: string;
  student_id: string;
  class_name: string;
  course_name: string;
  concept_description: string;
  media_type: ArtworkMediaType;
  youtube_url: string;
}

type DraftImage =
  | { key: string; kind: "existing"; id: string; url: string }
  | { key: string; kind: "cover"; url: string }
  | { key: string; kind: "new"; file: File; url: string };

function draftsFromArtwork(art: AdminArtworkRecord): DraftImage[] {
  if (art.images && art.images.length > 0) {
    return [...art.images]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((image) => ({
        key: image.id,
        kind: "existing" as const,
        id: image.id,
        url: image.thumb_url || image.image_url,
      }));
  }
  if (art.media_type !== "VIDEO" && art.cover_image_url) {
    return [{ key: "cover", kind: "cover", url: art.cover_image_url }];
  }
  return [];
}

function revokeDroppedDrafts(previous: DraftImage[], next: DraftImage[]) {
  const kept = new Set(
    next.filter((item) => item.kind === "new").map((item) => item.url)
  );
  for (const item of previous) {
    if (item.kind === "new" && !kept.has(item.url)) {
      URL.revokeObjectURL(item.url);
    }
  }
}

const DEFAULT_CATEGORIES = [
  "Poster & Typography",
  "In ấn & Nghệ thuật",
  "Thiết kế Biên tập",
  "Nhiếp ảnh Nghệ thuật",
  "Nhận diện Thương hiệu",
  "Đồ họa Chuyển động",
];

export function MyArtworksStudio({
  user,
  initialArtworks,
  initialEvents,
  initialCourses,
}: MyArtworksStudioProps) {
  const [artworks, setArtworks] =
    useState<AdminArtworkRecord[]>(initialArtworks);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [editingArtwork, setEditingArtwork] =
    useState<AdminArtworkRecord | null>(null);
  const [qrTarget, setQrTarget] = useState<AdminArtworkRecord | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const clientNowMs = useClientNow();
  const activeEvents = useMemo(
    () =>
      initialEvents.filter((ev) =>
        clientNowMs !== null
          ? getEventPhase(ev.starts_at, ev.ends_at, clientNowMs) === "ACTIVE"
          : ev.phase === "ACTIVE"
      ),
    [initialEvents, clientNowMs]
  );

  const categorySuggestions = useMemo(() => {
    const set = new Set<string>(DEFAULT_CATEGORIES);
    for (const c of initialCourses) {
      if (c.name) set.add(c.name);
    }
    return Array.from(set);
  }, [initialCourses]);

  const buildEmptyForm = useCallback(
    (): SubmissionFormState => ({
      event_id: activeEvents[0]?.id ?? "",
      title: "",
      author_name: user.full_name || "",
      student_id: "",
      class_name: "",
      course_name: DEFAULT_CATEGORIES[0],
      concept_description: "",
      media_type: "IMAGE",
      youtube_url: "",
    }),
    [activeEvents, user.full_name]
  );

  const [form, setForm] = useState<SubmissionFormState>(buildEmptyForm);
  const [draftImages, setDraftImages] = useState<DraftImage[]>([]);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isResolvingYt, setIsResolvingYt] = useState(false);
  const [ytResolvedMeta, setYtResolvedMeta] = useState<{
    title: string;
    channelTitle: string;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [toast, setToast] = useState<{
    message: string;
    tone: "ok" | "error";
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function replaceDrafts(next: DraftImage[]) {
    revokeDroppedDrafts(draftImages, next);
    setDraftImages(next);
  }

  const showToast = useCallback(
    (message: string, tone: "ok" | "error" = "ok") => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      setToast({ message, tone });
      toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  function openCreateDrawer() {
    setEditingArtwork(null);
    setForm(buildEmptyForm());
    replaceDrafts([]);
    setPreviewUrl(null);
    setYtResolvedMeta(null);
    setFormError(null);
    setIsDrawerOpen(true);
  }

  function openEditDrawer(art: AdminArtworkRecord) {
    setEditingArtwork(art);
    setForm({
      event_id: art.event_id ?? activeEvents[0]?.id ?? "",
      title: art.title,
      author_name: art.author_name,
      student_id: art.student_id ?? "",
      class_name: art.class_name ?? "",
      course_name: art.course_name ?? DEFAULT_CATEGORIES[0],
      concept_description: art.concept_description ?? "",
      media_type: art.media_type,
      youtube_url: art.youtube_url ?? "",
    });
    replaceDrafts(draftsFromArtwork(art));
    setPreviewUrl(art.media_type === "VIDEO" ? art.cover_image_url : null);
    setYtResolvedMeta(null);
    setFormError(null);
    setIsDrawerOpen(true);
  }

  function addDraftFiles(files: FileList | File[]) {
    const incoming = Array.from(files).filter((file) =>
      file.type.startsWith("image/")
    );
    if (incoming.length === 0) {
      setFormError("Chỉ nhận tệp ảnh JPG, PNG, WebP hoặc AVIF.");
      return;
    }
    const room = MAX_COLLECTION_IMAGES - draftImages.length;
    if (room <= 0) {
      setFormError(`Một bộ sưu tập tối đa ${MAX_COLLECTION_IMAGES} ảnh.`);
      return;
    }
    const accepted = incoming.slice(0, room);
    const next = [
      ...draftImages,
      ...accepted.map((file) => ({
        key: `n${Math.random().toString(36).slice(2, 10)}`,
        kind: "new" as const,
        file,
        url: URL.createObjectURL(file),
      })),
    ];
    replaceDrafts(next);
    if (incoming.length > room) {
      setFormError(
        `Chỉ thêm được ${room} ảnh nữa. Tối đa ${MAX_COLLECTION_IMAGES} ảnh.`
      );
    } else {
      setFormError(null);
    }
  }

  function makeDraftCover(key: string) {
    const current = draftImages;
    const index = current.findIndex((item) => item.key === key);
    if (index <= 0) return;
    const next = [...current];
    const [picked] = next.splice(index, 1);
    next.unshift(picked);
    replaceDrafts(next);
  }

  function removeDraft(key: string) {
    replaceDrafts(draftImages.filter((item) => item.key !== key));
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.length) addDraftFiles(e.dataTransfer.files);
  }

  async function handleResolveYouTube() {
    if (!form.youtube_url.trim()) {
      setFormError("Vui lòng dán đường dẫn YouTube của tác phẩm.");
      return;
    }
    setIsResolvingYt(true);
    setFormError(null);
    try {
      const res = await fetch("/api/youtube/resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: form.youtube_url.trim() }),
      });
      const json = (await res.json()) as {
        video?: {
          canonicalUrl: string;
          title: string;
          channelTitle: string;
          thumbnailUrl: string;
        };
        error?: string;
      };
      if (!res.ok || !json.video) {
        throw new Error(json.error || "Không thể lấy video từ YouTube.");
      }
      setForm((prev) => ({
        ...prev,
        youtube_url: json.video!.canonicalUrl,
        title: prev.title || json.video!.title,
      }));
      setPreviewUrl(json.video.thumbnailUrl);
      setYtResolvedMeta({
        title: json.video.title,
        channelTitle: json.video.channelTitle,
      });
      showToast("Đã lấy thông tin video từ YouTube thành công.");
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Lỗi gọi YouTube API."
      );
    } finally {
      setIsResolvingYt(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!form.event_id) {
      setFormError("Vui lòng chọn sự kiện đang diễn ra.");
      return;
    }
    if (!form.title.trim() || !form.author_name.trim()) {
      setFormError("Vui lòng nhập Tên tác phẩm và Họ tên sinh viên.");
      return;
    }
    if (form.media_type === "VIDEO" && !form.youtube_url.trim()) {
      setFormError("Vui lòng dán đường dẫn video YouTube.");
      return;
    }
    if (form.media_type === "IMAGE" && draftImages.length === 0) {
      setFormError("Vui lòng chọn ít nhất một ảnh cho tác phẩm hoặc bộ sưu tập.");
      return;
    }

    setIsSubmitting(true);
    try {
      const fd = new FormData();
      fd.set("event_id", form.event_id);
      fd.set("title", form.title.trim());
      fd.set("author_name", form.author_name.trim());
      fd.set("student_id", form.student_id.trim());
      fd.set("class_name", form.class_name.trim());
      fd.set("course_name", form.course_name.trim());
      fd.set("concept_description", form.concept_description.trim());
      fd.set("media_type", form.media_type);
      if (form.media_type === "VIDEO") {
        fd.set("youtube_url", form.youtube_url.trim());
      } else {
        fd.set(
          "image_plan",
          JSON.stringify(
            draftImages.map((item) => {
              if (item.kind === "existing") {
                return { kind: "existing", id: item.id };
              }
              if (item.kind === "cover") return { kind: "cover" };
              return { kind: "new", key: item.key };
            })
          )
        );
        for (const item of draftImages) {
          if (item.kind === "new") {
            fd.set(`image_file_${item.key}`, item.file);
          }
        }
      }

      const endpoint = editingArtwork
        ? `/api/submissions/${editingArtwork.id}`
        : "/api/submissions";
      const method = editingArtwork ? "PATCH" : "POST";

      const res = await fetch(endpoint, { method, body: fd });
      const json = (await res.json()) as {
        artwork?: AdminArtworkRecord;
        error?: string;
      };

      if (!res.ok || !json.artwork) {
        throw new Error(json.error || "Gửi tác phẩm thất bại.");
      }

      const saved = json.artwork;
      if (editingArtwork) {
        setArtworks((prev) => prev.map((a) => (a.id === saved.id ? saved : a)));
        showToast("Đã cập nhật và gửi duyệt lại tác phẩm.");
      } else {
        setArtworks((prev) => [saved, ...prev]);
        showToast("Đã nộp tác phẩm! Vui lòng chờ Admin hoặc Giáo viên duyệt.");
      }
      setIsDrawerOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Lỗi nộp tác phẩm.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleWithdraw(art: AdminArtworkRecord) {
    const ok = window.confirm(
      `Bạn chắc chắn muốn rút lại bài nộp "${art.title}"?`
    );
    if (!ok) return;

    setDeletingId(art.id);
    try {
      const res = await fetch(`/api/submissions/${art.id}`, {
        method: "DELETE",
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Không thể rút lại bài nộp.");
      setArtworks((prev) => prev.filter((item) => item.id !== art.id));
      showToast(`Đã rút lại "${art.title}".`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Lỗi xóa bài nộp.",
        "error"
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="gallery-surface min-h-screen bg-white text-[#0d0c22]">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-[#e7e7e9] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-[66px] max-w-[1160px] items-center justify-between gap-4 px-5 sm:px-8">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#f3f3f6] px-3.5 text-[13px] font-semibold text-[#0d0c22] hover:bg-[#ecebf0]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Triển lãm</span>
            </Link>
            <span className="hidden h-4 w-px bg-[#e7e7e9] sm:block" />
            <div className="flex items-center gap-2">
              <Image
                src="/images/logo-fit-tdc.png"
                alt="Logo Khoa Công nghệ Thông tin - Trường Cao Đẳng Công Nghệ Thủ Đức"
                width={28}
                height={28}
                className="hidden h-7 w-7 shrink-0 object-contain sm:block"
              />
              <span className="text-[15px] font-bold text-[#0d0c22]">
                Tác phẩm của tôi
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/ranking"
              className="hidden h-9 items-center gap-1.5 rounded-full border border-[#e7e7e9] px-3.5 text-[12.5px] font-semibold text-[#0d0c22] hover:bg-[#faf9fb] sm:inline-flex"
            >
              <Trophy className="h-3.5 w-3.5 text-[#ea4c89]" />
              <span>Bảng Xếp hạng</span>
            </Link>

            <button
              type="button"
              onClick={openCreateDrawer}
              disabled={activeEvents.length === 0}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[#0d0c22] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#3a3546] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Plus className="h-4 w-4" />
              <span>Nộp tác phẩm</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1160px] px-5 pt-8 pb-20 sm:px-8">
        {/* Page Heading + Active Event Banner */}
        <div className="flex flex-col justify-between gap-4 border-b border-[#e7e7e9] pb-6 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-[28px] font-bold tracking-[-0.025em] text-[#0d0c22]">
              Tác phẩm của bạn
            </h1>
            <p className="mt-1 text-[14px] text-[#6e6d7a]">
              Nộp tác phẩm ảnh hoặc video YouTube theo sự kiện đang mở. Mã QR sẽ
              được cấp tự động ngay khi Admin hoặc Giáo viên duyệt bài.
            </p>
          </div>
          <div className="text-[12.5px] text-[#6e6d7a]">
            Đang đăng nhập: <strong className="text-[#0d0c22]">{user.email}</strong>
          </div>
        </div>

        {/* Active Events Notice */}
        {activeEvents.length === 0 ? (
          <div className="mt-6 flex items-start gap-3 rounded-[16px] border border-amber-200 bg-amber-50/70 px-4 py-3.5 text-[13px] text-amber-900">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <strong>Hiện chưa có sự kiện nào đang mở nhận tác phẩm.</strong>{" "}
              Vui lòng chờ Quản trị viên tạo hoặc mở thời gian cho sự kiện mới.
            </div>
          </div>
        ) : (
          <div className="mt-6 flex flex-wrap items-center gap-2 rounded-[16px] border border-[#e7e7e9] bg-[#faf9fb] px-4 py-3 text-[12.5px]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#0d0c22]">
              <Calendar className="h-3.5 w-3.5 text-[#ea4c89]" />
              Sự kiện đang mở nộp bài:
            </span>
            {activeEvents.map((ev) => (
              <span
                key={ev.id}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 font-medium text-[#0d0c22] ring-1 ring-[#e7e7e9]"
              >
                <span className="font-mono text-[11px] font-bold text-[#ea4c89]">
                  {ev.code}
                </span>
                <span>{ev.name}</span>
              </span>
            ))}
          </div>
        )}

        {/* Submitted Artworks Grid */}
        {artworks.length === 0 ? (
          <div className="mt-8 rounded-[22px] border border-dashed border-[#e7e7e9] bg-[#faf9fb] px-6 py-16 text-center">
            <ImagePlus className="mx-auto h-10 w-10 text-[#98959f]" />
            <h2 className="mt-3 text-[17px] font-bold text-[#0d0c22]">
              Bạn chưa nộp tác phẩm nào
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-[13.5px] text-[#6e6d7a]">
              Tải lên một ảnh, một bộ sưu tập nhiều ảnh, hoặc dán đường dẫn video
              YouTube để tham gia triển lãm Trường Cao Đẳng Công Nghệ Thủ Đức.
            </p>
            <button
              type="button"
              onClick={openCreateDrawer}
              disabled={activeEvents.length === 0}
              className="mt-5 inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full bg-[#0d0c22] px-5 text-[13.5px] font-semibold text-white hover:bg-[#3a3546] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Plus className="h-4 w-4" />
              <span>Nộp tác phẩm đầu tiên</span>
            </button>
          </div>
        ) : (
          <div className="mt-7 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {artworks.map((art) => {
              const isPublished = art.status === "PUBLISHED";
              const isPending = art.status === "PENDING";
              const isRejected = art.status === "REJECTED";
              const canEdit = isPending || isRejected;

              return (
                <article
                  key={art.id}
                  className="flex flex-col overflow-hidden rounded-[18px] border border-[#e7e7e9] bg-white transition-shadow hover:shadow-sm"
                >
                  {/* Thumbnail */}
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#f3f3f6]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={art.cover_thumb_url || art.cover_image_url}
                      alt={art.title}
                      className="h-full w-full object-cover"
                    />
                    {(art.images?.length ?? 0) > 1 && (
                      <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-[#0d0c22]/85 px-2 py-0.5 text-[11px] font-semibold text-white">
                        <Images className="h-3 w-3" />
                        {art.images!.length} ảnh
                      </span>
                    )}
                    <div className="absolute top-3 left-3 flex items-center gap-1.5">
                      {isPublished && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600/95 px-2.5 py-0.5 text-[11px] font-semibold text-white shadow-xs">
                          <CheckCircle2 className="h-3 w-3" />
                          Đã duyệt
                        </span>
                      )}
                      {isPending && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/95 px-2.5 py-0.5 text-[11px] font-semibold text-white shadow-xs">
                          <Clock className="h-3 w-3" />
                          Chờ duyệt
                        </span>
                      )}
                      {isRejected && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-600/95 px-2.5 py-0.5 text-[11px] font-semibold text-white shadow-xs">
                          <XCircle className="h-3 w-3" />
                          Cần chỉnh sửa
                        </span>
                      )}
                    </div>

                    {art.media_type === "VIDEO" && (
                      <span className="absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-full bg-[#0d0c22]/85 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
                        <Play className="h-3 w-3 fill-current" />
                        <span>Video</span>
                      </span>
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        {art.event_name && (
                          <span className="rounded-full bg-[#fdedf3] px-2 py-0.5 font-semibold text-[#ea4c89]">
                            {art.event_code} · {art.event_name}
                          </span>
                        )}
                      </div>

                      <h3 className="mt-2 line-clamp-1 text-[16px] font-bold text-[#0d0c22]">
                        {art.title}
                      </h3>
                      <p className="mt-0.5 text-[12.5px] text-[#6e6d7a]">
                        {art.author_name}
                        {art.class_name ? ` · ${art.class_name}` : ""}
                      </p>

                      {isPublished && (
                        <div className="mt-3 flex items-center justify-between rounded-xl bg-[#faf9fb] px-3 py-2 text-[12px]">
                          <span className="inline-flex items-center gap-1.5 font-medium text-[#524b63]">
                            <MapPin className="h-3.5 w-3.5 text-[#ea4c89]" />
                            <span>
                              {art.exhibit_location_note || "Đang cập nhật vị trí"}
                            </span>
                          </span>
                          <span className="inline-flex items-center gap-1 font-semibold text-[#0d0c22] tabular-nums">
                            <Heart className="h-3 w-3 fill-[#ea4c89] text-[#ea4c89]" />
                            {art.vote_count}
                          </span>
                        </div>
                      )}

                      {isPending && (
                        <div className="mt-3 flex items-center gap-1.5 rounded-xl bg-[#faf9fb] px-3 py-2 text-[11.5px] text-[#6e6d7a]">
                          <Lock className="h-3.5 w-3.5 shrink-0 text-[#98959f]" />
                          <span>
                            Mã QR sẽ mở tải ngay sau khi Admin/Giáo viên duyệt.
                          </span>
                        </div>
                      )}

                      {isRejected && art.rejection_reason && (
                        <div className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-[12px] text-rose-700 ring-1 ring-rose-200">
                          <strong>Góp ý từ Ban tổ chức:</strong>{" "}
                          {art.rejection_reason}
                        </div>
                      )}
                    </div>

                    {/* Footer actions */}
                    <div className="mt-4 flex items-center gap-2 border-t border-[#f3f3f6] pt-3">
                      {isPublished && art.qr_token && (
                        <>
                          <button
                            type="button"
                            onClick={() => setQrTarget(art)}
                            className="inline-flex h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#0d0c22] px-3 text-[12.5px] font-semibold text-white hover:bg-[#3a3546]"
                          >
                            <QrCode className="h-3.5 w-3.5 text-[#ea4c89]" />
                            <span>Xem & Tải QR</span>
                          </button>
                          <Link
                            href={`/artwork/${encodeURIComponent(art.slug)}`}
                            title="Mở trang chi tiết tác phẩm"
                            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#e7e7e9] text-[#524b63] hover:bg-[#faf9fb] hover:text-[#0d0c22]"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                        </>
                      )}

                      {canEdit && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditDrawer(art)}
                            className="inline-flex h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#e7e7e9] bg-white px-3 text-[12.5px] font-semibold text-[#0d0c22] hover:bg-[#faf9fb]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>
                              {isRejected ? "Sửa & Nộp lại" : "Chỉnh sửa"}
                            </span>
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === art.id}
                            onClick={() => handleWithdraw(art)}
                            title="Rút lại bài nộp"
                            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#e7e7e9] text-[#524b63] hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                          >
                            {deletingId === art.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* ================================================================= */}
      {/* SUBMIT / EDIT ARTWORK DRAWER                                      */}
      {/* ================================================================= */}
      {isDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !isSubmitting) {
              setIsDrawerOpen(false);
            }
          }}
          className="fixed inset-0 z-50 flex justify-end bg-[#060318]/50 backdrop-blur-xs"
        >
          <div className="flex h-full w-full max-w-[540px] flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#e7e7e9] px-6 py-4">
              <h2 className="text-[16px] font-bold text-[#0d0c22]">
                {editingArtwork ? "Chỉnh sửa & Gửi duyệt lại" : "Nộp tác phẩm mới"}
              </h2>
              <button
                type="button"
                onClick={() => setIsDrawerOpen(false)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#524b63] hover:bg-[#f3f3f6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex-1 space-y-4 overflow-y-auto p-6"
            >
              {formError && (
                <div className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-[13px] font-medium text-rose-700 ring-1 ring-rose-200">
                  {formError}
                </div>
              )}

              {/* Event Selector */}
              <div>
                <label className="mb-1.5 block text-[12.5px] font-semibold text-[#0d0c22]">
                  Chọn Sự kiện tham gia *
                </label>
                <select
                  required
                  value={form.event_id}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, event_id: e.target.value }))
                  }
                  className="h-10 w-full rounded-xl border border-[#e7e7e9] bg-[#faf9fb] px-3 text-[13px] text-[#0d0c22] outline-none focus:border-[#0d0c22] focus:bg-white"
                >
                  {activeEvents.length === 0 ? (
                    <option value="">Hiện không có sự kiện đang mở</option>
                  ) : (
                    activeEvents.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.name} ({ev.code}) — Hạn{" "}
                        {formatEventTimeRange(ev.starts_at, ev.ends_at)}
                      </option>
                    ))
                  )}
                </select>
              </div>

              {/* Media Type Toggle */}
              <div>
                <label className="mb-1.5 block text-[12.5px] font-semibold text-[#0d0c22]">
                  Định dạng tác phẩm *
                </label>
                <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#faf9fb] p-1 ring-1 ring-[#e7e7e9]">
                  <button
                    type="button"
                    onClick={() =>
                      setForm((f) => ({ ...f, media_type: "IMAGE" }))
                    }
                    className={`inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg text-[13px] font-semibold transition-colors ${
                      form.media_type === "IMAGE"
                        ? "bg-[#0d0c22] text-white"
                        : "text-[#524b63] hover:text-[#0d0c22]"
                    }`}
                  >
                    <ImagePlus className="h-4 w-4" />
                    <span>Bộ sưu tập</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((f) => ({ ...f, media_type: "VIDEO" }))
                    }
                    className={`inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg text-[13px] font-semibold transition-colors ${
                      form.media_type === "VIDEO"
                        ? "bg-[#0d0c22] text-white"
                        : "text-[#524b63] hover:text-[#0d0c22]"
                    }`}
                  >
                    <Video className="h-4 w-4" />
                    <span>Video YouTube</span>
                  </button>
                </div>
              </div>

              {form.media_type === "VIDEO" ? (
                <div className="space-y-2.5">
                  <label className="block text-[12.5px] font-semibold text-[#0d0c22]">
                    Link Video YouTube *
                  </label>
                  <p className="text-[11.5px] text-[#6e6d7a]">
                    Đăng video lên YouTube (Công khai hoặc Không công khai), sau
                    đó dán link vào đây để hệ thống lấy video qua YouTube API.
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="url"
                      required
                      value={form.youtube_url}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, youtube_url: e.target.value }))
                      }
                      placeholder="https://www.youtube.com/watch?v=..."
                      className="h-10 flex-1 rounded-xl border border-[#e7e7e9] bg-[#faf9fb] px-3 text-[13px] outline-none focus:border-[#0d0c22] focus:bg-white"
                    />
                    <button
                      type="button"
                      disabled={isResolvingYt}
                      onClick={handleResolveYouTube}
                      className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[#0d0c22] px-3.5 text-[12.5px] font-semibold text-white hover:bg-[#3a3546] disabled:opacity-50"
                    >
                      {isResolvingYt && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      )}
                      <span>Kiểm tra</span>
                    </button>
                  </div>

                  {previewUrl && (
                    <div className="overflow-hidden rounded-xl border border-[#e7e7e9] bg-[#faf9fb]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={previewUrl}
                        alt="Video thumbnail"
                        className="h-44 w-full object-cover"
                      />
                      {ytResolvedMeta && (
                        <div className="px-3 py-2 text-[12px]">
                          <div className="truncate font-semibold text-[#0d0c22]">
                            {ytResolvedMeta.title}
                          </div>
                          {ytResolvedMeta.channelTitle && (
                            <div className="text-[#6e6d7a]">
                              Kênh: {ytResolvedMeta.channelTitle}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-[12.5px] font-semibold text-[#0d0c22]">
                      Ảnh trong bộ sưu tập
                    </p>
                    <p className="text-[11.5px] text-[#6e6d7a] tabular-nums">
                      {draftImages.length}/{MAX_COLLECTION_IMAGES}
                    </p>
                  </div>
                  <p className="text-[11.5px] leading-relaxed text-[#6e6d7a]">
                    Một ảnh vẫn là một tác phẩm. Thêm từ hai ảnh để tạo bộ sưu
                    tập. Ảnh đầu tiên là ảnh bìa trên gallery.
                  </p>
                  {draftImages.length > 0 && (
                    <ul className="grid grid-cols-3 gap-2">
                      {draftImages.map((item, index) => (
                        <li
                          key={item.key}
                          className="relative aspect-square overflow-hidden rounded-xl bg-[#f3f3f6] ring-1 ring-[#e7e7e9]"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={item.url}
                            alt={index === 0 ? "Ảnh bìa" : `Ảnh ${index + 1}`}
                            className="h-full w-full object-cover"
                          />
                          <span className="absolute top-1.5 left-1.5 rounded-full bg-[#0d0c22]/85 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                            {index === 0 ? "Bìa" : index + 1}
                          </span>
                          <div className="absolute right-1 bottom-1 flex gap-1">
                            {index > 0 && (
                              <button
                                type="button"
                                onClick={() => makeDraftCover(item.key)}
                                className="cursor-pointer rounded-full bg-white/95 px-1.5 py-0.5 text-[10px] font-semibold text-[#0d0c22] shadow-sm"
                              >
                                Đặt bìa
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => removeDraft(item.key)}
                              aria-label={`Xóa ảnh ${index + 1}`}
                              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-white/95 text-[#0d0c22] shadow-sm"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    className={`cursor-pointer rounded-2xl border-2 border-dashed px-4 py-5 text-center transition-colors ${
                      isDragging
                        ? "border-[#ea4c89] bg-[#fdedf3]/50"
                        : "border-[#e7e7e9] bg-[#faf9fb] hover:border-[#98959f]"
                    }`}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files?.length) addDraftFiles(e.target.files);
                        e.target.value = "";
                      }}
                    />
                    <UploadCloud className="mx-auto h-7 w-7 text-[#98959f]" />
                    <p className="mt-2 text-[13px] font-semibold text-[#0d0c22]">
                      {draftImages.length === 0
                        ? "Chọn hoặc kéo thả ảnh"
                        : "Thêm ảnh vào bộ sưu tập"}
                    </p>
                    <p className="mt-1 text-[11.5px] text-[#6e6d7a]">
                      JPG, PNG, WebP. Mỗi ảnh tối đa 15MB, cả bộ tối đa 60MB.
                    </p>
                  </div>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-[12.5px] font-semibold text-[#0d0c22]">
                  Tên tác phẩm *
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, title: e.target.value }))
                  }
                  placeholder="VD: Form & Noise — Áp phích Risograph"
                  className="h-10 w-full rounded-xl border border-[#e7e7e9] bg-[#faf9fb] px-3 text-[13.5px] outline-none focus:border-[#0d0c22] focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-[12.5px] font-semibold text-[#0d0c22]">
                    Họ và tên sinh viên *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.author_name}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, author_name: e.target.value }))
                    }
                    placeholder="Nguyễn Văn A"
                    className="h-10 w-full rounded-xl border border-[#e7e7e9] bg-[#faf9fb] px-3 text-[13.5px] outline-none focus:border-[#0d0c22] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[12.5px] font-semibold text-[#0d0c22]">
                    Mã số sinh viên (MSSV) *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.student_id}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, student_id: e.target.value }))
                    }
                    placeholder="VD: 24211TT4099"
                    className="h-10 w-full rounded-xl border border-[#e7e7e9] bg-[#faf9fb] px-3 text-[13px] outline-none focus:border-[#0d0c22] focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-[12.5px] font-semibold text-[#0d0c22]">
                    Lớp *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.class_name}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, class_name: e.target.value }))
                    }
                    placeholder="VD: ĐH22-A1"
                    className="h-10 w-full rounded-xl border border-[#e7e7e9] bg-[#faf9fb] px-3 text-[13px] outline-none focus:border-[#0d0c22] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[12.5px] font-semibold text-[#0d0c22]">
                    Thể loại / Môn học
                  </label>
                  <input
                    type="text"
                    list="student-category-list"
                    value={form.course_name}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, course_name: e.target.value }))
                    }
                    className="h-10 w-full rounded-xl border border-[#e7e7e9] bg-[#faf9fb] px-3 text-[13px] outline-none focus:border-[#0d0c22] focus:bg-white"
                  />
                  <datalist id="student-category-list">
                    {categorySuggestions.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[12.5px] font-semibold text-[#0d0c22]">
                  Mô tả ý tưởng *
                </label>
                <textarea
                  rows={3}
                  required
                  value={form.concept_description}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      concept_description: e.target.value,
                    }))
                  }
                  placeholder="Giới thiệu ngắn gọn về ý tưởng, thông điệp và kỹ thuật thể hiện của tác phẩm..."
                  className="w-full rounded-xl border border-[#e7e7e9] bg-[#faf9fb] p-3 text-[13.5px] outline-none focus:border-[#0d0c22] focus:bg-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[#e7e7e9] pt-4">
                <button
                  type="button"
                  onClick={() => setIsDrawerOpen(false)}
                  className="h-10 cursor-pointer rounded-full border border-[#e7e7e9] px-4 text-[13px] font-semibold text-[#524b63]"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || activeEvents.length === 0}
                  className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-[#0d0c22] px-5 text-[13px] font-semibold text-white hover:bg-[#3a3546] disabled:opacity-50"
                >
                  {isSubmitting && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  <span>
                    {editingArtwork ? "Gửi duyệt lại" : "Nộp tác phẩm"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* QR Code Modal (Unlocked only for PUBLISHED artworks) */}
      <ArtworkQrModal artwork={qrTarget} onClose={() => setQrTarget(null)} />

      {/* Toast */}
      {toast && (
        <div className="pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2">
          <div
            className={`rounded-full px-4 py-2 text-[12.5px] font-semibold text-white shadow-xl whitespace-nowrap ${
              toast.tone === "error" ? "bg-rose-600" : "bg-[#0d0c22]"
            }`}
          >
            {toast.message}
          </div>
        </div>
      )}
    </div>
  );
}
