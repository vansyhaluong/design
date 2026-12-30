"use client";

import { GalleryCombobox } from "@/components/shared/GalleryCombobox";
import { latestApprovedAuthor, normalizeStudentId, studentIdError } from "@/lib/author-identity";
import { AwardBadges } from "@/components/shared/EventAwards";

import { GalleryThemeToggle } from "@/components/shared/GalleryThemeToggle";
import { ReviewBell } from "@/components/shared/ReviewBell";

import { FormatPicker, type Format } from "@/components/shared/ArtworkFormatViews";
import { appendProject, emptyProject, PROJECT_LABELS, type Project } from "@/lib/project";
import { ProjectFields, ProjectMembers, ProjectInfo } from "@/components/shared/ProjectFields";
import { DepartmentPicker, changeDepartment } from "@/components/shared/DepartmentPicker";
import { submissionError, type Department } from "@/lib/departments";
import { formatOf, useArtworkDraft } from "@/components/shared/ArtworkDraft";
import { ThemePicker } from "@/components/submissions/ThemePicker";
import { appliesToDepartment, scopedSelection, readSelection, type Theme, type ThemeSelection } from "@/lib/themes";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import Image from "next/image";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
  Heart,
  History,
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
  X,
  XCircle,
} from "lucide-react";
import { ArtworkQrModal } from "@/components/shared/ArtworkQrModal";

import { receiving } from "@/lib/events";
import { useClientNow } from "@/hooks/useClientNow";
import type {
  AdminArtworkRecord,
  ArtworkReview,
  AuthUser,
  ExhibitionEvent,
} from "@/types/database";

const submissionColumns = "lg:grid-cols-[minmax(0,416px)_minmax(0,1fr)] lg:gap-x-6";

const reviewDate = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  day: "2-digit", month: "2-digit", year: "numeric",
  hour: "2-digit", minute: "2-digit",
});

function ReviewHistory({ reviews, decisionId }: { reviews: ArtworkReview[]; decisionId?: string }) {
  return (
    <details className="group mt-3 rounded-xl border border-[#e7e7e9] text-[12px]">
      <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-xl px-3 font-semibold text-[#524b63] hover:bg-[#faf9fb] focus-visible:outline-[#ea4c89] [&::-webkit-details-marker]:hidden">
        <History aria-hidden="true" className="size-4" />
        Lịch sử xét duyệt ({reviews.length})
        <ChevronDown aria-hidden="true" className="ml-auto size-4 group-open:rotate-180" />
      </summary>
      <ol className="max-h-64 divide-y divide-[#f3f3f6] overflow-y-auto px-3">
        {reviews.map((review) => (
          <li key={review.id} id={`decision-${review.id}`} className={`scroll-mt-24 py-2.5 ${decisionId === review.id ? "bg-[#fdedf3]/45" : ""}`}>
            <div className="flex flex-wrap items-center justify-between gap-1">
              {review.reason ? (
                <span className="inline-flex items-center gap-1 font-semibold text-rose-700">
                  <XCircle aria-hidden="true" className="size-3.5" /> Từ chối
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                  <CheckCircle2 aria-hidden="true" className="size-3.5" /> Đã duyệt
                </span>
              )}
              <time dateTime={review.reviewed_at} title="Giờ Việt Nam" className="text-[11px] text-[#6e6d7a] tabular-nums">
                {reviewDate.format(new Date(review.reviewed_at))}
              </time>
            </div>
            {review.reason && (
              <p className="mt-1.5 leading-5 wrap-anywhere whitespace-pre-wrap text-[#524b63]">
                <strong>Lý do</strong> — {review.reason}
              </p>
            )}
          </li>
        ))}
      </ol>
    </details>
  );
}

interface MyArtworksStudioProps {
  departments: Department[];
  decisionId?: string;
  openSubmission?: boolean;
  initialEventId?: string;
  user: AuthUser;
  initialArtworks: AdminArtworkRecord[];
  initialEvents: ExhibitionEvent[];
  initialThemes: Theme[];
}

interface SubmissionFormState {
  department_id: string;
  event_id: string;
  title: string;
  author_name: string;
  student_id: string;
  selection: ThemeSelection;
  concept_description: string;
  project: Project;
  media_type: Format;
  youtube_url: string;
}


export function MyArtworksStudio({
  departments,
  decisionId,
  openSubmission = false,
  initialEventId,
  user,
  initialArtworks,
  initialEvents,
  initialThemes: themes,
}: MyArtworksStudioProps) {
  const [artworks, setArtworks] =
    useState<AdminArtworkRecord[]>(initialArtworks);
  const initialEdit = decisionId ? initialArtworks.find(art =>
    art.status === "REJECTED" && art.reviews?.[0]?.id === decisionId &&
    initialEvents.some(event => event.id === art.event_id && receiving(event, null))
  ) : undefined;
  const [editingArtwork, setEditingArtwork] =
    useState<AdminArtworkRecord | null>(initialEdit ?? null);
  const [qrTarget, setQrTarget] = useState<AdminArtworkRecord | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const clientNowMs = useClientNow(5000);
  const activeEvents = useMemo(
    () =>
      initialEvents.filter(ev => receiving(ev, clientNowMs)),
    [initialEvents, clientNowMs]
  );


  const approvedAuthor = useMemo(() => latestApprovedAuthor(initialArtworks, user.id), [initialArtworks, user.id]);
  const buildEmptyForm = useCallback(
    (): SubmissionFormState => ({
      department_id: "",
      event_id: activeEvents[0]?.id ?? "",
      title: "",
      author_name: approvedAuthor?.author_name ?? user.full_name ?? "",
      student_id: approvedAuthor?.student_id ?? "",
      selection: {theme_ids: [], theme_suggestion: null},
      concept_description: "",
      project: emptyProject,
      media_type: "IMAGE",
      youtube_url: "",
    }),
    [activeEvents, approvedAuthor, user.full_name]
  );

  const requestedEvent = initialEventId
    ? activeEvents.find(event => event.id === initialEventId)
    : activeEvents[0];
  function editForm(art: AdminArtworkRecord): SubmissionFormState {
    const department_id = submissionError(departments, activeEvents.find(ev => ev.id === art.event_id)?.department_ids,
        art.department_id ?? "", formatOf(art)) ? "" : art.department_id ?? "";
    return {
      event_id: art.event_id ?? activeEvents[0]?.id ?? "",
      title: art.title,
      author_name: art.author_name,
      student_id: art.student_id ?? "",
      selection: scopedSelection(themes, {theme_ids:art.theme_ids,theme_suggestion:art.theme_suggestion ?? null}, department_id),
      concept_description: art.concept_description ?? "",
      department_id,
      project: art.project ?? emptyProject,
      media_type: formatOf(art),
      youtube_url: art.youtube_url ?? "",
    };
  }
  const [isDrawerOpen, setIsDrawerOpen] = useState(!!initialEdit || (openSubmission && !!requestedEvent));
  const [form, setForm] = useState<SubmissionFormState>(() => initialEdit ? editForm(initialEdit) : ({
    ...buildEmptyForm(),
    event_id: requestedEvent?.id ?? "",
  }));

  const selectedEvent = activeEvents.find(event => event.id === form.event_id);
  const allowed = departments.find(d => d.id === form.department_id)?.forms;
  const issue = submissionError(departments, selectedEvent?.department_ids, form.department_id, form.media_type);
  const [previewUrl, setPreviewUrl] = useState<string | null>(initialEdit?.media_type === "VIDEO" ? initialEdit.cover_image_url : null);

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
  const draft = useArtworkDraft(form.media_type, setFormError, initialEdit);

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

  const submissionDialog = useRef<HTMLDialogElement>(null);
  const handledDecision = useRef(false);
  useEffect(() => {
    if ((!openSubmission && !decisionId) || isDrawerOpen) return;
    if (decisionId) {
      if (handledDecision.current) return;
      handledDecision.current = true;
      const row = document.getElementById(`decision-${decisionId}`);
      const history = row?.closest("details");
      if (history) history.open = true;
      row?.scrollIntoView({ block: "center" });
    }
    const url = new URL(window.location.href);
    url.searchParams.delete("decision");
    url.searchParams.delete("submit");
    url.searchParams.delete("event");
    window.history.replaceState(null, "", url);
  }, [openSubmission, decisionId, isDrawerOpen]);

  useEffect(() => {
    const dialog = submissionDialog.current;
    if (!isDrawerOpen || !dialog) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.showModal();
    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
    };
  }, [isDrawerOpen]);

  function openCreateDrawer() {
    setEditingArtwork(null);
    setForm(buildEmptyForm());
    draft.reset();
    setPreviewUrl(null);
    setYtResolvedMeta(null);
    setFormError(null);
    setIsDrawerOpen(true);
  }

  function openEditDrawer(art: AdminArtworkRecord) {
    setEditingArtwork(art);
    setForm(editForm(art));
    draft.reset(art);
    setPreviewUrl(art.media_type === "VIDEO" ? art.cover_image_url : null);
    setYtResolvedMeta(null);
    setFormError(null);
    setIsDrawerOpen(true);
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
      setFormError("Vui lòng chọn sự kiện đang nhận bài.");
      return;
    }
    if (issue) return setFormError(issue);
    if (!form.title.trim() || !form.author_name.trim()) {
      setFormError("Vui lòng nhập Tên tác phẩm và Họ tên sinh viên.");
      return;
    }
    const studentId = normalizeStudentId(form.student_id);
    const idError = studentIdError(studentId);
    if (idError) {
      setFormError(idError);
      return;
    }
    if (form.media_type === "VIDEO" && !form.youtube_url.trim()) {
      setFormError("Vui lòng dán đường dẫn video YouTube.");
      return;
    }

    setIsSubmitting(true);
    try {
      const fd = new FormData();
      fd.set("department_id", form.department_id);
      fd.set("event_id", form.event_id);
      fd.set("title", form.title.trim());
      fd.set("author_name", form.author_name.trim());
      fd.set("student_id", studentId);
      const selection = readSelection(form.selection, true);
      for (const id of selection.theme_ids) fd.append("theme_ids",id);
      if (selection.theme_suggestion) fd.set("theme_suggestion",selection.theme_suggestion);
      fd.set("concept_description", form.concept_description.trim());
      fd.set("media_type", form.media_type);
      if (form.media_type === "PROJECT") appendProject(fd, form.project);
      if (form.media_type === "VIDEO") {
        fd.set("youtube_url", form.youtube_url.trim());
      } else {
        draft.append(fd);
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
    <div className="gallery-page gallery-management gallery-surface min-h-screen bg-white text-[#0d0c22]">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-[#e7e7e9] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-[66px] max-w-[1160px] items-center justify-between gap-2 px-3 sm:gap-4 sm:px-8">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <Link
              href="/"
              aria-label="Về trang triển lãm"
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[#f3f3f6] px-2.5 text-[13px] sm:px-3.5 font-semibold text-[#0d0c22] hover:bg-[#ecebf0]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Triển lãm</span>
            </Link>
            <span className="hidden h-4 w-px bg-[#e7e7e9] sm:block" />
            <div className="flex min-w-0 items-center gap-2">
              <Image
                src="/images/logo-fit-tdc.png"
                alt="Logo Khoa Công nghệ Thông tin - Trường Cao Đẳng Công Nghệ Thủ Đức"
                width={28}
                height={28}
                className="hidden h-7 w-7 shrink-0 object-contain sm:block"
              />
              <span className="truncate text-[14px] sm:text-[15px] font-bold text-[#0d0c22]">
                Tác phẩm của tôi
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {user.role !== "ADMIN" && <ReviewBell key={user.id} authorId={user.id} />}
            <GalleryThemeToggle />
            <Link
              href="/ranking"
              className="hidden h-9 items-center gap-1.5 rounded-full border border-[#e7e7e9] px-3.5 text-[12.5px] font-semibold text-[#0d0c22] hover:bg-[#faf9fb] md:inline-flex"
            >
              <Trophy className="h-3.5 w-3.5 text-[#ea4c89]" />
              <span>Bảng Xếp hạng</span>
            </Link>

            <button
              type="button"
              onClick={openCreateDrawer}
              disabled={activeEvents.length === 0}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[#0d0c22] px-3 sm:px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#3a3546] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Plus className="h-4 w-4" />
              <span className="max-sm:sr-only">Nộp tác phẩm</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1160px] px-5 pt-8 pb-20 sm:px-8">
        <h1 className="border-b border-[#e7e7e9] pb-4 text-[28px] font-bold tracking-[-0.025em] text-[#0d0c22]">
          Tác phẩm của bạn
        </h1>

        {/* Active Events Notice */}
        {initialEventId && !requestedEvent && activeEvents.length > 0 && (
          <p role="status" className="mt-5 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
            Sự kiện bạn chọn hiện không nhận bài. Bạn có thể chọn sự kiện khác khi nộp tác phẩm.
          </p>
        )}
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
                {ev.name}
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
              const canEdit = (isPending || isRejected) && (!art.event_id || activeEvents.some(e => e.id === art.event_id));
              const exhibition = initialEvents.find(e => e.id === art.event_id);
              const waiting = exhibition && (clientNowMs === null ? exhibition.phase === "UPCOMING" : clientNowMs < Date.parse(exhibition.starts_at));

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
                    {(art.project || (art.images?.length ?? 0) > 1) && (
                      <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-[#0d0c22]/85 px-2 py-0.5 text-[11px] font-semibold text-white">
                        <Images className="h-3 w-3" />
                        {art.project ? PROJECT_LABELS[art.project.kind] : "Bộ sưu tập"} · {art.images?.length || 1} ảnh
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
                            {art.event_name}
                          </span>
                        )}
                      </div>

                      <h3 className="mt-2 line-clamp-1 text-[16px] font-bold text-[#0d0c22]">
                        {art.title}
                      </h3>
                      <AwardBadges event={initialEvents.find(ev => ev.id === art.event_id)} id={art.id}/>
                      <p className="mt-0.5 text-[12.5px] text-[#6e6d7a]">
                        {art.author_name}
                        {art.class_name ? ` · ${art.class_name}` : ""}
                      </p>

                      <p className="mt-1 text-xs text-[#524b63]">{themes.filter(t=>art.theme_ids.includes(t.id)).map(t=>t.name).join(" · ")}</p>
                      {art.project && <details className="mt-2 text-xs">
                        <summary className="cursor-pointer py-1 font-medium text-[#524b63]">Thông tin dự án</summary>
                        <ProjectInfo art={art} />
                      </details>}
                      {art.theme_suggestion && <p className="mt-1 text-xs text-amber-800">Đề xuất: {art.theme_suggestion}</p>}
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
                        <div className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-[12px] wrap-anywhere text-rose-700 ring-1 ring-rose-200">
                          <strong>Góp ý từ Ban tổ chức:</strong>{" "}
                          {art.rejection_reason}
                        </div>
                      )}
                      {!!art.reviews?.length && <ReviewHistory reviews={art.reviews} decisionId={decisionId} />}
                    </div>

                    {/* Footer actions */}
                    <div className="mt-4 flex items-center gap-2 border-t border-[#f3f3f6] pt-3">
                      {isPublished && waiting && <span className="text-xs text-[#6e6d7a]">Trưng bày từ {new Date(exhibition.starts_at).toLocaleString("vi-VN")}</span>}
                      {!canEdit && (isPending || isRejected) && <span className="text-xs text-[#6e6d7a]">Ngoài thời gian nhận bài</span>}
                      {isPublished && !waiting && art.qr_token && (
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
        <dialog
          ref={submissionDialog}
          onCancel={(event) => {
            event.preventDefault();
            if (!isSubmitting) setIsDrawerOpen(false);
          }}
          aria-modal="true"
          aria-labelledby="submission-dialog-title"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !isSubmitting) {
              setIsDrawerOpen(false);
            }
          }}
          className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none items-stretch justify-center bg-transparent p-0 text-inherit open:flex backdrop:bg-[#060318]/50 backdrop:backdrop-blur-xs lg:items-center lg:p-4"
        >
          <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-white lg:h-auto lg:max-h-[calc(100dvh-2rem)] lg:max-w-[960px] lg:rounded-2xl lg:border lg:border-[#e7e7e9] lg:shadow-2xl">
            {/* Fixed Header */}
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#e7e7e9] bg-white px-4 py-3 sm:px-5 lg:px-6">
              <div className="min-w-0">
                <h2
                  id="submission-dialog-title"
                  className="truncate text-[16px] font-bold tracking-[-0.015em] text-[#0d0c22]"
                >
                  {form.media_type === "PROJECT" ? (editingArtwork ? "Chỉnh sửa dự án" : "Nộp dự án") : editingArtwork
                    ? "Chỉnh sửa tác phẩm"
                    : "Nộp tác phẩm mới"}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Đóng hộp thoại"
                disabled={isSubmitting}
                onClick={() => setIsDrawerOpen(false)}
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#524b63] transition-colors hover:bg-[#f3f3f6] hover:text-[#0d0c22] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ea4c89]/40"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex min-h-0 flex-1 flex-col"
            >
              {/* Single Compact Scrolling Content Region */}
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5 lg:px-6">
                {editingArtwork?.status === "REJECTED" && editingArtwork.rejection_reason && (
                  <p className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-[13px] leading-5 wrap-anywhere whitespace-pre-wrap text-rose-700">
                    <strong>Lý do từ chối</strong> — {editingArtwork.rejection_reason}
                  </p>
                )}
                <div className={`mb-4 grid min-w-0 grid-cols-1 items-end gap-3 ${departments.length ? `sm:grid-cols-2 ${submissionColumns}` : ""}`}>
                  {/* Event Selector */}
                  <div className="min-w-0">
                    <label
                      htmlFor="submission-event"
                      className="mb-1 flex flex-wrap items-baseline justify-between gap-x-2 text-[12.5px] font-semibold text-[#0d0c22]"
                    >
                      Sự kiện *
                      {selectedEvent && (
                        <span className="text-[11.5px] font-medium text-[#6e6d7a]">
                          Hạn nộp {new Date(selectedEvent.submission_ends_at).toLocaleString("vi-VN", {
                            day: "2-digit", month: "2-digit", year: "numeric",
                            hour: "2-digit", minute: "2-digit",
                          })}
                        </span>
                      )}
                    </label>
                    <GalleryCombobox id="submission-event" label="Sự kiện" required className="max-w-full"
                      value={form.event_id} onChange={event_id => setForm(f => ({ ...f, event_id,
                        ...changeDepartment(departments, themes, activeEvents.find(ev => ev.id === event_id)?.department_ids, f.department_id, f)
                      }))}
                      options={activeEvents.length
                        ? activeEvents.map(ev => ({ value: ev.id, label: ev.name }))
                        : [{ value: "", label: "Hiện không có sự kiện đang mở", disabled: true }]}/>
                  </div>

                  <DepartmentPicker items={departments} scope={selectedEvent?.department_ids} value={form.department_id}
                    onChange={id => {
                      setFormError(null);
                      setForm(f => ({ ...f, ...changeDepartment(departments, themes, selectedEvent?.department_ids, id, f) }));
                    }} />
                </div>
                <div className={`grid grid-cols-1 gap-5 lg:items-start ${submissionColumns}`}>
                  {/* Media and project details */}
                  <div className="min-w-0 space-y-3 lg:[&_[data-dropzone]]:min-h-72">
                    <FormatPicker allowed={allowed}
                      value={form.media_type}
                      onChange={(media_type) => {
                        setFormError(null);
                        setForm((f) => ({ ...f, media_type }));
                      }}
                    />

                    {editingArtwork?.project && form.media_type !== "PROJECT" && <p className="text-sm text-amber-800">Khi đổi hình thức và lưu, thông tin dự án và thành viên sẽ bị xóa.</p>}
                    {form.media_type === "PROJECT" && <ProjectFields value={form.project}
                      onChange={project => setForm(f => ({...f,project}))} />}
                    {form.media_type === "VIDEO" ? (
                      <div className="space-y-2.5">
                        <div className="space-y-1">
                          <label
                            htmlFor="submission-youtube-url"
                            className="block text-[12.5px] font-semibold text-[#0d0c22]"
                          >
                            Link Video YouTube *
                          </label>
                          <p className="text-[11.5px] leading-snug text-[#6e6d7a]">
                            Đăng video ở chế độ Công khai hoặc Không công khai,
                            sau đó dán link và bấm Kiểm tra.
                          </p>
                        </div>

                        <div className="flex min-w-0 gap-2">
                          <input
                            id="submission-youtube-url"
                            type="url"
                            required
                            value={form.youtube_url}
                            onChange={(e) =>
                              setForm((f) => ({
                                ...f,
                                youtube_url: e.target.value,
                              }))
                            }
                            placeholder="https://www.youtube.com/watch?v=..."
                            className="h-9.5 min-w-0 flex-1 rounded-xl border border-[#e7e7e9] bg-[#faf9fb] px-3 text-[13px] text-[#0d0c22] outline-none transition-colors placeholder:text-[#766d8f] focus:border-[#0d0c22] focus:bg-white"
                          />
                          <button
                            type="button"
                            disabled={isResolvingYt}
                            onClick={handleResolveYouTube}
                            className="inline-flex h-9.5 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[#0d0c22] px-3 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#3a3546] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ea4c89]/40 disabled:opacity-50"
                          >
                            {isResolvingYt && (
                              <Loader2
                                className="h-3.5 w-3.5 animate-spin"
                                aria-hidden="true"
                              />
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
                              className="aspect-video max-h-48 w-full object-cover"
                            />
                            {ytResolvedMeta && (
                              <div className="border-t border-[#e7e7e9] bg-white px-3 py-2 text-[12px]">
                                <div className="truncate font-semibold text-[#0d0c22]">
                                  {ytResolvedMeta.title}
                                </div>
                                {ytResolvedMeta.channelTitle && (
                                  <div className="truncate text-[#6e6d7a]">
                                    Kênh: {ytResolvedMeta.channelTitle}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ) : (
                      draft.editor
                    )}
                  </div>

                  {/* Right Column: Form Details */}
                  <div className="min-w-0 space-y-3">
                    {/* Title */}
                    <div>
                      <label
                        htmlFor="submission-title"
                        className="mb-1 block text-[12.5px] font-semibold text-[#0d0c22]"
                      >
                        {form.media_type === "PROJECT" ? "Tên dự án" : form.media_type === "COLLECTION"
                          ? "Tên bộ sưu tập"
                          : "Tên tác phẩm"}{" "}
                        *
                      </label>
                      <input
                        id="submission-title"
                        type="text"
                        required
                        value={form.title}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, title: e.target.value }))
                        }
                        placeholder={form.media_type === "PROJECT" ? "Ví dụ: Thư viện số TDC" : "VD: Form & Noise — Áp phích Risograph"}
                        className="h-9.5 w-full rounded-xl border border-[#e7e7e9] bg-[#faf9fb] px-3 text-[13px] text-[#0d0c22] outline-none transition-colors placeholder:text-[#766d8f] focus:border-[#0d0c22] focus:bg-white"
                      />
                    </div>

                    {/* Theme Picker */}
                    <div className="min-w-0">
                      <ThemePicker
                        themes={themes.filter(t => appliesToDepartment(t,form.department_id))} allowOther={true}
                        value={form.selection}
                        onChange={(selection) =>
                          setForm((f) => ({ ...f, selection }))
                        }
                      />
                    </div>

                    {/* Concept Description */}
                    <div>
                      <label
                        htmlFor="submission-concept"
                        className="mb-1 block text-[12.5px] font-semibold text-[#0d0c22]"
                      >
                        {form.media_type === "PROJECT" ? "Mô tả dự án *" : "Mô tả ý tưởng *"}
                      </label>
                      <textarea
                        id="submission-concept"
                        rows={2}
                        required
                        value={form.concept_description}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            concept_description: e.target.value,
                          }))
                        }
                        placeholder={form.media_type === "PROJECT" ? "Dự án dành cho ai, giúp giải quyết vấn đề gì?" : "Giới thiệu ngắn gọn về ý tưởng, thông điệp và kỹ thuật thể hiện của tác phẩm..."}
                        className="w-full resize-y rounded-xl border border-[#e7e7e9] bg-[#faf9fb] px-3 py-2 text-[13px] leading-snug text-[#0d0c22] outline-none transition-colors placeholder:text-[#766d8f] focus:border-[#0d0c22] focus:bg-white"
                      />
                    </div>

                    <div className="grid gap-3 border-t border-[#f3f3f6] pt-3 sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                      <div>
                        <label
                          htmlFor="submission-author-name"
                          className="mb-1 block text-[12.5px] font-semibold text-[#0d0c22]"
                        >
                          {form.media_type === "PROJECT" ? "Người đại diện" : "Họ và tên sinh viên"} *
                        </label>
                        <input
                          id="submission-author-name"
                          type="text"
                          required
                          value={form.author_name}
                          onChange={(e) =>
                            setForm((f) => ({
                              ...f,
                              author_name: e.target.value,
                            }))
                          }
                          placeholder="Nguyễn Văn A"
                          className="h-9.5 w-full rounded-xl border border-[#e7e7e9] bg-[#faf9fb] px-3 text-[13px] text-[#0d0c22] outline-none transition-colors placeholder:text-[#766d8f] focus:border-[#0d0c22] focus:bg-white"
                        />
                      </div>

                      <div className="min-w-0">
                        <label
                          htmlFor="submission-student-id"
                          className="mb-1 block text-[12.5px] font-semibold text-[#0d0c22]"
                        >
                          Mã số sinh viên *
                        </label>
                        <input
                          id="submission-student-id"
                          type="text"
                          required
                          value={form.student_id}
                          onBlur={()=>setForm(f=>({...f,student_id:normalizeStudentId(f.student_id)}))}
                          onChange={(e) =>
                            setForm((f) => ({
                              ...f,
                              student_id: e.target.value,
                            }))
                          }
                          placeholder="VD: 24211TT4099"
                          className="h-9.5 w-full rounded-xl border border-[#e7e7e9] bg-[#faf9fb] px-3 text-[13px] text-[#0d0c22] outline-none transition-colors placeholder:text-[#766d8f] focus:border-[#0d0c22] focus:bg-white"
                        />
                      </div>
                    </div>
                    {form.media_type === "PROJECT" && <ProjectMembers value={form.project}
                      onChange={project => setForm(f => ({...f,project}))} />}
                  </div>
                </div>
              </div>

              {/* Fixed Bottom Action Bar + Errors Near Actions */}
              <div className="shrink-0 border-t border-[#e7e7e9] bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5 lg:px-6 lg:py-3">
                {formError && (
                  <div
                    role="alert"
                    className="mb-2.5 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[12.5px] font-medium text-rose-700"
                  >
                    <AlertCircle
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600"
                      aria-hidden="true"
                    />
                    <span className="min-w-0 break-words">{formError}</span>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => setIsDrawerOpen(false)}
                    className="h-9.5 cursor-pointer rounded-full border border-[#e7e7e9] bg-white px-4 text-[13px] font-semibold text-[#524b63] transition-colors hover:bg-[#faf9fb] hover:text-[#0d0c22] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ea4c89]/40"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting || !selectedEvent || !!issue}
                    className="inline-flex h-9.5 cursor-pointer items-center gap-2 rounded-full bg-[#0d0c22] px-5 text-[13px] font-semibold text-white transition-colors hover:bg-[#3a3546] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ea4c89]/40 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isSubmitting && (
                      <Loader2
                        className="h-3.5 w-3.5 animate-spin"
                        aria-hidden="true"
                      />
                    )}
                    <span>
                      {editingArtwork ? "Gửi duyệt lại" : form.media_type === "PROJECT" ? "Nộp dự án" : "Nộp tác phẩm"}
                    </span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </dialog>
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
