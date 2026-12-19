"use client";

import { GalleryThemeToggle } from "@/components/shared/GalleryThemeToggle";

import { FormatPicker, type Format, FormatFilter } from "@/components/shared/ArtworkFormatViews";
import { formatOf, useArtworkDraft, ReviewMedia } from "@/components/shared/ArtworkDraft";
import { ThemePicker } from "@/components/submissions/ThemePicker";
import { readSelection, type Theme, type ThemeSelection } from "@/lib/themes";
import { AdminThemesPanel, ThemeResolution } from "./AdminThemesPanel";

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
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Database,
  Eye,
  EyeOff,
  GraduationCap,
  Heart,
  ImagePlus,
  Loader2,
  MapPin,
  Pencil,
  Play,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Trash2,
  Trophy,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { AdminEventsPanel } from "@/components/admin/AdminEventsPanel";
import { AdminUsersPanel } from "@/components/admin/AdminUsersPanel";
import { EventQrBatchModal } from "@/components/admin/EventQrBatchModal";
import { ArtworkQrModal } from "@/components/shared/ArtworkQrModal";
import type {
  AdminArtworkRecord,
  ArtworkReview,
  ArtworkStatus,
  AuthUser,
  ExhibitionEvent,
  Profile,
} from "@/types/database";

const reviewTime = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  hour: "2-digit", minute: "2-digit",
  day: "2-digit", month: "2-digit", year: "numeric",
});

function ReviewInfo({ entry }: { entry: ArtworkReview }) {
  return (
    <div className="mt-1.5 w-40 text-[11.5px] leading-4 text-[#6e6d7a]">
      <p className="wrap-anywhere font-medium text-[#524b63]">
        {entry.reason ? "Từ chối bởi" : "Duyệt bởi"} {entry.reviewer_name}
      </p>
      <time dateTime={entry.reviewed_at} title="Giờ Việt Nam">
        {reviewTime.format(new Date(entry.reviewed_at))}
      </time>
      {entry.reason && (
        <details className="mt-1 text-rose-600">
          <summary className="cursor-pointer">Lý do từ chối</summary>
          <p className="mt-1 wrap-anywhere whitespace-pre-wrap">{entry.reason}</p>
        </details>
      )}
    </div>
  );
}

interface AdminArtworkManagerProps {
  admin: AuthUser;
  initialArtworks: AdminArtworkRecord[];
  initialThemes: Theme[];
  initialEvents: ExhibitionEvent[];
  initialUsers: Profile[];
}

type AdminTab = "ARTWORKS" | "THEMES" | "EVENTS" | "USERS";
type StatusFilter = "ALL" | "PENDING" | "PUBLISHED" | "REJECTED" | "HIDDEN";

interface FormState {
  title: string;
  author_name: string;
  student_id: string;
  selection: ThemeSelection;
  event_id: string;
  exhibit_location_note: string;
  exhibit_code: string;
  concept_description: string;
  status: ArtworkStatus;
  rejection_reason: string;
  media_type: Format;
  youtube_url: string;
  image_url: string;
}


const DEFAULT_LOCATIONS = [
  "Sảnh trưng bày A",
  "Phòng triển lãm B2",
  "Studio Đồ họa C1",
  "Khu trưng bày ngoài trời",
];

const EMPTY_FORM: FormState = {
  title: "",
  author_name: "",
  student_id: "",
  selection: {theme_ids: [], theme_suggestion: null},
  event_id: "",
  exhibit_location_note: DEFAULT_LOCATIONS[0],
  exhibit_code: "",
  concept_description: "",
  status: "PUBLISHED",
  rejection_reason: "",
  media_type: "IMAGE",
  youtube_url: "",
  image_url: "",
};

function renderStatusBadge(status: ArtworkStatus) {
  switch (status) {
    case "PENDING":
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11.5px] font-semibold text-amber-700 ring-1 ring-amber-200">
          <Clock className="h-3 w-3" />
          Chờ duyệt
        </span>
      );
    case "PUBLISHED":
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11.5px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
          <CheckCircle2 className="h-3 w-3" />
          Đã duyệt
        </span>
      );
    case "REJECTED":
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11.5px] font-semibold text-rose-700 ring-1 ring-rose-200">
          <XCircle className="h-3 w-3" />
          Bị từ chối
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-[#f3f3f6] px-2.5 py-0.5 text-[11.5px] font-medium text-[#6e6d7a]">
          <EyeOff className="h-3 w-3" />
          Đang ẩn
        </span>
      );
  }
}

export function AdminArtworkManager({
  admin,
  initialArtworks,
  initialThemes,
  initialEvents,
  initialUsers,
}: AdminArtworkManagerProps) {
  const isAdmin = admin.role === "ADMIN";

  const [activeTab, setActiveTab] = useState<AdminTab>("ARTWORKS");
  const [artworks, setArtworks] =
    useState<AdminArtworkRecord[]>(initialArtworks);
  const [themes, setThemes] = useState<Theme[]>(initialThemes);
  const [events, setEvents] = useState<ExhibitionEvent[]>(initialEvents);
  const [users, setUsers] = useState<Profile[]>(initialUsers);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [eventFilter, setEventFilter] = useState<string>("ALL");
  const selectedEvent = events.find((event) => event.id === eventFilter);
  const teacherQrEvent = admin.role === "TEACHER" ? selectedEvent : undefined;

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [togglingIds, setTogglingIds] = useState<Record<string, boolean>>({});
  const [deletingTarget, setDeletingTarget] =
    useState<AdminArtworkRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Quick Approve + Location Modal
  const [approvingTarget, setApprovingTarget] =
    useState<AdminArtworkRecord | null>(null);
  const [qrBatchEvent, setQrBatchEvent] = useState<ExhibitionEvent | null>(null);
  const [approveLocation, setApproveLocation] = useState(DEFAULT_LOCATIONS[0]);
  const [approveCode, setApproveCode] = useState("");
  const [isApproving, setIsApproving] = useState(false);

  // Quick Reject Modal
  const [rejectingTarget, setRejectingTarget] =
    useState<AdminArtworkRecord | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [isRejecting, setIsRejecting] = useState(false);

  // QR Modal
  const [qrTarget, setQrTarget] = useState<AdminArtworkRecord | null>(null);

  // Create / Edit Slide-Over Drawer State
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [editingArtwork, setEditingArtwork] =
    useState<AdminArtworkRecord | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [isResolvingYt, setIsResolvingYt] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Floating Toast
  const [toast, setToast] = useState<{
    message: string;
    tone: "ok" | "error";
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const draft = useArtworkDraft(form.media_type, setFormError);
  const [formatFilter, setFormatFilter] = useState<Format | "ALL">("ALL");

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


  const counts = useMemo(() => {
    let pending = 0;
    let published = 0;
    let rejected = 0;
    let hidden = 0;
    let totalVotes = 0;
    for (const a of artworks) {
      totalVotes += a.vote_count ?? 0;
      if (a.status === "PENDING") pending += 1;
      else if (a.status === "PUBLISHED") published += 1;
      else if (a.status === "REJECTED") rejected += 1;
      else hidden += 1;
    }
    return {
      total: artworks.length,
      pending,
      published,
      rejected,
      hidden,
      totalVotes,
    };
  }, [artworks]);

  const matchingArtworks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return artworks.filter((a) => {
      if (statusFilter === "PENDING" && a.status !== "PENDING") return false;
      if (statusFilter === "PUBLISHED" && a.status !== "PUBLISHED") return false;
      if (statusFilter === "REJECTED" && a.status !== "REJECTED") return false;
      if (
        statusFilter === "HIDDEN" &&
        a.status !== "DRAFT" &&
        a.status !== "ARCHIVED"
      ) {
        return false;
      }

      if (eventFilter === "NONE" && a.event_id) return false;
      if (eventFilter !== "ALL" && eventFilter !== "NONE" && a.event_id !== eventFilter) {
        return false;
      }

      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.author_name.toLowerCase().includes(q) ||
        (a.student_id ?? "").toLowerCase().includes(q) ||
        (a.class_name ?? "").toLowerCase().includes(q) ||
        (a.event_name ?? "").toLowerCase().includes(q) ||
        (a.exhibit_location_note ?? "").toLowerCase().includes(q)
      );
    });
  }, [artworks, searchQuery, statusFilter, eventFilter]);

  const formatCounts = { ALL: matchingArtworks.length, IMAGE: 0, COLLECTION: 0, VIDEO: 0 };
  for (const art of matchingArtworks) formatCounts[formatOf(art)]++;
  const filteredArtworks = matchingArtworks.filter(art => formatFilter === "ALL" || formatOf(art) === formatFilter);

  async function refreshAll() {
    setIsRefreshing(true);
    try {
      const res = await fetch("/api/admin/artworks", { cache: "no-store" });
      const json = (await res.json()) as {
        artworks?: AdminArtworkRecord[];
        themes?: Theme[];
        events?: ExhibitionEvent[];
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || "Tải lại thất bại.");
      if (json.artworks) {
        setArtworks(json.artworks);
        setApprovingTarget(prev=>prev ? json.artworks?.find(art=>art.id===prev.id) ?? null : null);
      }
      if (json.themes) setThemes(json.themes);
      if (json.events) setEvents(json.events);
      showToast("Đã đồng bộ dữ liệu mới nhất.");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Lỗi đồng bộ dữ liệu.",
        "error"
      );
    } finally {
      setIsRefreshing(false);
    }
  }

  async function handleSeedCurated() {
    setIsSeeding(true);
    try {
      const res = await fetch("/api/admin/artworks/seed", { method: "POST" });
      const json = (await res.json()) as {
        inserted?: number;
        artworks?: AdminArtworkRecord[];
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || "Không thể nạp dữ liệu mẫu.");
      await refreshAll();
      showToast(
        json.inserted
          ? `Đã nạp ${json.inserted} tác phẩm mẫu vào Supabase.`
          : "Các tác phẩm mẫu đã tồn tại trong Supabase."
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Lỗi nạp dữ liệu mẫu.",
        "error"
      );
    } finally {
      setIsSeeding(false);
    }
  }

  function openApproveModal(art: AdminArtworkRecord) {
    setApprovingTarget(art);
    setApproveLocation(art.exhibit_location_note || DEFAULT_LOCATIONS[0]);
    setApproveCode(art.exhibit_code || "");
  }

  async function handleConfirmApprove(e: FormEvent) {
    e.preventDefault();
    if (!approvingTarget || approvingTarget.theme_suggestion) return;
    setIsApproving(true);
    try {
      const res = await fetch(`/api/admin/artworks/${approvingTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "PUBLISHED",
          exhibit_location_note: approveLocation.trim() || null,
          exhibit_code: approveCode.trim() || null,
        }),
      });
      const json = (await res.json()) as {
        artwork?: AdminArtworkRecord;
        error?: string;
      };
      if (!res.ok || !json.artwork) {
        throw new Error(json.error || "Duyệt tác phẩm thất bại.");
      }
      setArtworks((prev) =>
        prev.map((a) => (a.id === json.artwork!.id ? json.artwork! : a))
      );
      showToast(`Đã duyệt "${json.artwork.title}" và mở khóa mã QR.`);
      setApprovingTarget(null);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Lỗi duyệt tác phẩm.",
        "error"
      );
    } finally {
      setIsApproving(false);
    }
  }

  function openRejectModal(art: AdminArtworkRecord) {
    setRejectingTarget(art);
    setRejectReason(art.rejection_reason || "");
  }

  async function handleConfirmReject(e: FormEvent) {
    e.preventDefault();
    if (!rejectingTarget || !rejectReason.trim()) return;
    setIsRejecting(true);
    try {
      const res = await fetch(`/api/admin/artworks/${rejectingTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "REJECTED",
          rejection_reason: rejectReason.trim(),
        }),
      });
      const json = (await res.json()) as {
        artwork?: AdminArtworkRecord;
        error?: string;
      };
      if (!res.ok || !json.artwork) {
        throw new Error(json.error || "Từ chối tác phẩm thất bại.");
      }
      setArtworks((prev) =>
        prev.map((a) => (a.id === json.artwork!.id ? json.artwork! : a))
      );
      showToast(`Đã chuyển "${json.artwork.title}" sang trạng thái bị từ chối.`);
      setRejectingTarget(null);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Lỗi từ chối tác phẩm.",
        "error"
      );
    } finally {
      setIsRejecting(false);
    }
  }

  async function handleTogglePublish(art: AdminArtworkRecord) {
    const nextStatus: ArtworkStatus =
      art.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
    setTogglingIds((prev) => ({ ...prev, [art.id]: true }));
    try {
      const res = await fetch(`/api/admin/artworks/${art.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = (await res.json()) as {
        artwork?: AdminArtworkRecord;
        error?: string;
      };
      if (!res.ok || !json.artwork) {
        throw new Error(json.error || "Cập nhật trạng thái thất bại.");
      }
      setArtworks((prev) =>
        prev.map((item) => (item.id === art.id ? json.artwork! : item))
      );
      showToast(
        nextStatus === "PUBLISHED"
          ? `Đã hiển thị "${art.title}" trên triển lãm.`
          : `Đã ẩn "${art.title}" khỏi triển lãm.`
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Lỗi đổi trạng thái.",
        "error"
      );
    } finally {
      setTogglingIds((prev) => {
        const next = { ...prev };
        delete next[art.id];
        return next;
      });
    }
  }

  async function handleConfirmDelete() {
    if (!deletingTarget) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/admin/artworks/${deletingTarget.id}`, {
        method: "DELETE",
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Không thể xóa tác phẩm.");
      setArtworks((prev) => prev.filter((a) => a.id !== deletingTarget.id));
      showToast(`Đã xóa "${deletingTarget.title}".`);
      setDeletingTarget(null);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Lỗi xóa tác phẩm.",
        "error"
      );
    } finally {
      setIsDeleting(false);
    }
  }

  function openCreateDrawer() {
    setEditingArtwork(null);
    setForm({
      ...EMPTY_FORM,
      event_id: events[0]?.id ?? "",
    });
    draft.reset();
    setPreviewUrl(null);
    setFormError(null);
    setIsDrawerOpen(true);
  }

  function openEditDrawer(art: AdminArtworkRecord) {
    if (art.theme_suggestion && !isAdmin) {
      showToast("Cần quản trị viên xử lý đề xuất chủ đề trước.", "error");
      return;
    }
    setEditingArtwork(art);
    setForm({
      title: art.title,
      author_name: art.author_name,
      student_id: art.student_id ?? "",
      selection: {theme_ids: art.theme_ids,theme_suggestion: null},
      event_id: art.event_id ?? "",
      exhibit_location_note: art.exhibit_location_note ?? DEFAULT_LOCATIONS[0],
      exhibit_code: art.exhibit_code ?? "",
      concept_description: art.concept_description ?? "",
      status: art.status,
      rejection_reason: "",
      media_type: formatOf(art),
      youtube_url: art.youtube_url ?? "",
      image_url: art.cover_image_url,
    });
    draft.reset(art);
    setPreviewUrl(art.media_type === "VIDEO" ? art.cover_image_url : null);
    setFormError(null);
    setIsDrawerOpen(true);
  }


  async function handleResolveYouTube() {
    if (!form.youtube_url.trim()) {
      setFormError("Vui lòng dán đường dẫn video YouTube trước.");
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
          thumbnailUrl: string;
        };
        error?: string;
      };
      if (!res.ok || !json.video) {
        throw new Error(json.error || "Không thể lấy thông tin từ YouTube.");
      }
      setForm((prev) => ({
        ...prev,
        youtube_url: json.video!.canonicalUrl,
        title: prev.title || json.video!.title,
      }));
      setPreviewUrl(json.video.thumbnailUrl);
      showToast("Đã tải thành công thông tin video YouTube.");
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Lỗi kết nối YouTube API."
      );
    } finally {
      setIsResolvingYt(false);
    }
  }

  async function handleSaveArtwork(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!form.title.trim() || !form.author_name.trim()) {
      setFormError("Vui lòng nhập Tên tác phẩm và Tên sinh viên.");
      return;
    }

    if (form.media_type === "VIDEO" && !form.youtube_url.trim()) {
      setFormError("Vui lòng dán đường dẫn video YouTube.");
      return;
    }


    setIsSaving(true);
    try {
      const fd = new FormData();
      fd.set("title", form.title.trim());
      fd.set("author_name", form.author_name.trim());
      fd.set("student_id", form.student_id.trim());
      const selection = readSelection(form.selection, false);
      for (const id of selection.theme_ids) fd.append("theme_ids",id);
      if (selection.theme_suggestion) fd.set("theme_suggestion",selection.theme_suggestion);
      fd.set("event_id", form.event_id);
      fd.set("exhibit_location_note", form.exhibit_location_note.trim());
      fd.set("exhibit_code", form.exhibit_code.trim());
      fd.set("concept_description", form.concept_description.trim());
      fd.set("status", form.status);
      if (form.status === "REJECTED" && editingArtwork?.status !== "REJECTED") {
        fd.set("rejection_reason", form.rejection_reason.trim());
      }
      fd.set("media_type", form.media_type);
      if (form.media_type === "VIDEO") {
        fd.set("youtube_url", form.youtube_url.trim());
      } else {
        draft.append(fd);
      }

      const endpoint = editingArtwork
        ? `/api/admin/artworks/${editingArtwork.id}`
        : "/api/admin/artworks";
      const method = editingArtwork ? "PATCH" : "POST";

      const res = await fetch(endpoint, { method, body: fd });
      const json = (await res.json()) as {
        artwork?: AdminArtworkRecord;
        error?: string;
      };
      if (!res.ok || !json.artwork) {
        throw new Error(json.error || "Lưu tác phẩm thất bại.");
      }

      const saved = json.artwork;
      if (editingArtwork) {
        setArtworks((prev) => prev.map((a) => (a.id === saved.id ? saved : a)));
        showToast(`Đã cập nhật "${saved.title}".`);
      } else {
        setArtworks((prev) => [saved, ...prev]);
        showToast(`Đã thêm "${saved.title}".`);
      }
      setIsDrawerOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Lỗi lưu tác phẩm.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="gallery-page gallery-management gallery-surface min-h-screen bg-white text-[#0d0c22]">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 border-b border-[#e7e7e9] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-[66px] max-w-[1320px] items-center justify-between gap-2 px-3 sm:gap-4 sm:px-8">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <Link
              href="/"
              aria-label="Về trang triển lãm"
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[#f3f3f6] px-2.5 text-[13px] sm:px-3.5 font-semibold text-[#0d0c22] transition-colors hover:bg-[#ecebf0]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Triển lãm</span>
            </Link>
            <div className="hidden h-4 w-px bg-[#e7e7e9] sm:block" />
            <div className="flex min-w-0 items-center gap-2.5">
              <Image
                src="/images/logo-fit-tdc.png"
                alt="Logo Khoa Công nghệ Thông tin - Trường Cao Đẳng Công Nghệ Thủ Đức"
                width={28}
                height={28}
                className="hidden h-7 w-7 shrink-0 object-contain sm:block"
              />
              <span className="truncate text-[14px] sm:text-[15px] font-bold text-[#0d0c22]">
                {isAdmin ? "Quản trị Triển lãm" : "Khu vực Duyệt bài"}
              </span>
              <span
                className={`hidden sm:inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  isAdmin
                    ? "bg-[#0d0c22] text-white"
                    : "bg-[#fdedf3] text-[#ea4c89]"
                }`}
              >
                {!isAdmin && <GraduationCap className="h-3 w-3" />}
                {isAdmin ? "Admin" : "Giáo viên"}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <GalleryThemeToggle />
            <Link
              href="/ranking"
              className="hidden h-9 items-center gap-1.5 rounded-full border border-[#e7e7e9] px-3.5 text-[12.5px] font-semibold text-[#0d0c22] hover:bg-[#faf9fb] md:inline-flex"
            >
              <Trophy className="h-3.5 w-3.5 text-[#ea4c89]" />
              <span>Bảng Xếp hạng</span>
            </Link>
            <span className="hidden max-w-[180px] truncate text-[12.5px] text-[#6e6d7a] lg:inline">
              {admin.email}
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1320px] px-5 pt-7 pb-20 sm:px-8">
        {/* Role Navigation Tabs */}
        <div className="mb-7 flex flex-wrap items-center justify-between gap-4 border-b border-[#e7e7e9] pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("ARTWORKS")}
              className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-full px-4 text-[13.5px] font-semibold transition-colors ${
                activeTab === "ARTWORKS"
                  ? "bg-[#0d0c22] text-white"
                  : "bg-[#f3f3f6] text-[#524b63] hover:bg-[#ecebf0] hover:text-[#0d0c22]"
              }`}
            >
              <ImagePlus className="h-4 w-4" />
              <span>Tác phẩm & Duyệt bài</span>
              {counts.pending > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#ea4c89] px-1.5 text-[11px] font-bold text-white tabular-nums">
                  {counts.pending}
                </span>
              )}
            </button>

            {isAdmin && (
              <>
                <button type="button" onClick={()=>setActiveTab("THEMES")} aria-pressed={activeTab==="THEMES"}
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-[#f3f3f6] px-4 text-[13.5px] font-semibold text-[#524b63] aria-pressed:bg-[#0d0c22] aria-pressed:text-white">Quản lý chủ đề ({themes.length})</button>
                <button
                  type="button"
                  onClick={() => setActiveTab("EVENTS")}
                  className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-full px-4 text-[13.5px] font-semibold transition-colors ${
                    activeTab === "EVENTS"
                      ? "bg-[#0d0c22] text-white"
                      : "bg-[#f3f3f6] text-[#524b63] hover:bg-[#ecebf0] hover:text-[#0d0c22]"
                  }`}
                >
                  <Calendar className="h-4 w-4" />
                  <span>Sự kiện</span>
                  <span className="text-[11.5px] opacity-70 tabular-nums">
                    ({events.length})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("USERS")}
                  className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-full px-4 text-[13.5px] font-semibold transition-colors ${
                    activeTab === "USERS"
                      ? "bg-[#0d0c22] text-white"
                      : "bg-[#f3f3f6] text-[#524b63] hover:bg-[#ecebf0] hover:text-[#0d0c22]"
                  }`}
                >
                  <Users className="h-4 w-4" />
                  <span>Phân quyền Giáo viên</span>
                </button>
              </>
            )}
          </div>

          {activeTab === "ARTWORKS" && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={refreshAll}
                disabled={isRefreshing}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[#e7e7e9] px-3.5 text-[12.5px] font-semibold text-[#524b63] hover:bg-[#faf9fb] disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`}
                />
                <span>Làm mới</span>
              </button>

              {isAdmin && artworks.length === 0 && (
                <button
                  type="button"
                  onClick={handleSeedCurated}
                  disabled={isSeeding}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[#e7e7e9] bg-[#faf9fb] px-3.5 text-[12.5px] font-semibold text-[#0d0c22] hover:bg-[#f3f3f6] disabled:opacity-50"
                >
                  {isSeeding ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Database className="h-3.5 w-3.5 text-[#ea4c89]" />
                  )}
                  <span>Nạp 10 bài mẫu</span>
                </button>
              )}

              <button
                type="button"
                onClick={openCreateDrawer}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[#0d0c22] px-4 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#3a3546]"
              >
                <Plus className="h-4 w-4" />
                <span>Thêm tác phẩm</span>
              </button>
            </div>
          )}
        </div>

        {/* =============================================================== */}
        {/* TAB 1: ARTWORKS & MODERATION                                    */}
        {/* =============================================================== */}
        {activeTab === "ARTWORKS" && (
          <div className="space-y-6">
            {/* Compact Stats Strip */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-[16px] border border-[#e7e7e9] bg-[#faf9fb] px-4 py-3.5">
                <div className="text-[11.5px] font-medium text-[#6e6d7a]">
                  Chờ duyệt
                </div>
                <div className="mt-1 text-[24px] font-bold text-[#ea4c89] tabular-nums">
                  {counts.pending}
                </div>
              </div>
              <div className="rounded-[16px] border border-[#e7e7e9] bg-[#faf9fb] px-4 py-3.5">
                <div className="text-[11.5px] font-medium text-[#6e6d7a]">
                  Đã duyệt công khai
                </div>
                <div className="mt-1 text-[24px] font-bold text-[#0d0c22] tabular-nums">
                  {counts.published}
                </div>
              </div>
              <div className="rounded-[16px] border border-[#e7e7e9] bg-[#faf9fb] px-4 py-3.5">
                <div className="text-[11.5px] font-medium text-[#6e6d7a]">
                  Bị từ chối
                </div>
                <div className="mt-1 text-[24px] font-bold text-[#524b63] tabular-nums">
                  {counts.rejected}
                </div>
              </div>
              <div className="rounded-[16px] border border-[#e7e7e9] bg-[#faf9fb] px-4 py-3.5">
                <div className="text-[11.5px] font-medium text-[#6e6d7a]">
                  Tổng lượt bình chọn
                </div>
                <div className="mt-1 text-[24px] font-bold text-[#0d0c22] tabular-nums">
                  {counts.totalVotes}
                </div>
              </div>
            </div>

            {/* Filter Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { key: "ALL", label: `Tất cả (${counts.total})` },
                    { key: "PENDING", label: `Chờ duyệt (${counts.pending})` },
                    { key: "PUBLISHED", label: `Đã duyệt (${counts.published})` },
                    { key: "REJECTED", label: `Từ chối (${counts.rejected})` },
                    { key: "HIDDEN", label: `Đang ẩn (${counts.hidden})` },
                  ] as Array<{ key: StatusFilter; label: string }>
                ).map((pill) => (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => setStatusFilter(pill.key)}
                    className={`h-8 cursor-pointer rounded-full px-3.5 text-[12px] font-semibold transition-colors ${
                      statusFilter === pill.key
                        ? "bg-[#0d0c22] text-white"
                        : "bg-[#f3f3f6] text-[#524b63] hover:bg-[#ecebf0]"
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>

              <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto sm:max-w-full">
                <div className="relative w-full min-w-0 sm:w-56">
                  <select
                    aria-label="Lọc theo sự kiện"
                    value={eventFilter}
                    onChange={(e) => setEventFilter(e.target.value)}
                    className="block h-9 w-full min-w-0 appearance-none truncate rounded-full border border-[#e7e7e9] bg-[#faf9fb] pr-10 pl-3.5 text-[12.5px] font-medium text-[#0d0c22] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#ea4c89]"
                  >
                    <option value="ALL">Tất cả sự kiện</option>
                    <option value="NONE">Chưa gắn sự kiện</option>
                    {events.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-[#6e6d7a]" />
                </div>

                {teacherQrEvent && (
                  <button
                    type="button"
                    onClick={() => setQrBatchEvent(teacherQrEvent)}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[#e7e7e9] bg-white px-3.5 text-[12.5px] font-semibold text-[#0d0c22] transition-colors hover:bg-[#f3f3f6]"
                  >
                    <QrCode className="h-3.5 w-3.5 text-[#ea4c89]" />
                    <span>Tạo QR sự kiện này</span>
                  </button>
                )}

                <div className="relative w-full min-w-0 sm:w-56">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#98959f]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm tên bài, sinh viên, vị trí..."
                    className="h-9 w-full rounded-full border border-[#e7e7e9] bg-[#faf9fb] pr-3 pl-9 text-[12.5px] text-[#0d0c22] outline-none focus:border-[#0d0c22] focus:bg-white"
                  />
                </div>
              </div>
            </div>

            <FormatFilter value={formatFilter} onChange={setFormatFilter} counts={formatCounts} />
            {filteredArtworks.length === 0 ? (
              <div className="rounded-[20px] border border-dashed border-[#e7e7e9] bg-[#faf9fb] px-6 py-14 text-center">
                <p className="text-[14px] font-semibold text-[#0d0c22]">
                  Không có tác phẩm nào phù hợp bộ lọc hiện tại.
                </p>
              </div>
            ) : (
              <div className="overflow-hidden rounded-[18px] border border-[#e7e7e9] bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[900px] text-left">
                    <thead>
                      <tr className="border-b border-[#e7e7e9] bg-[#faf9fb] text-[11.5px] font-semibold text-[#6e6d7a]">
                        <th className="px-4 py-3">Tác phẩm</th>
                        <th className="px-4 py-3">Sinh viên</th>
                        <th className="px-4 py-3">Sự kiện & Vị trí</th>
                        <th className="px-4 py-3">Trạng thái</th>
                        <th className="px-4 py-3 text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f3f3f6] text-[13px]">
                      {filteredArtworks.map((art) => {
                        const isBusy = Boolean(togglingIds[art.id]);
                        return (
                          <tr key={art.id} className="hover:bg-[#faf9fb]/60">
                            <td className="px-4 py-3.5">
                              <div className="flex items-center gap-3">
                                <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-[10px] bg-[#ecebf0] ring-1 ring-black/[0.06]">
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={art.cover_thumb_url || art.cover_image_url}
                                    alt={art.title}
                                    className="h-full w-full object-cover"
                                  />
                                  {art.media_type === "VIDEO" && (
                                    <span className="absolute right-1 bottom-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#0d0c22]/85 text-white">
                                      <Play className="h-2.5 w-2.5 fill-current" />
                                    </span>
                                  )}
                                </div>
                                <div className="min-w-0 max-w-[260px]">
                                  <div className="truncate font-bold text-[#0d0c22]">
                                    {art.title}
                                  </div>
                                  <div className="mt-0.5 flex items-center gap-2 text-[11.5px] text-[#6e6d7a]">
                                    <span>
                                      {art.media_type === "VIDEO"
                                        ? "Video YouTube"
                                        : (art.images?.length ?? 0) > 1
                                          ? `Bộ sưu tập · ${art.images!.length} ảnh`
                                          : "Tác phẩm đơn"}
                                    </span>
                                    <span>·</span>
                                    <span className="inline-flex items-center gap-1 tabular-nums">
                                      <Heart className="h-3 w-3 fill-[#ea4c89] text-[#ea4c89]" />
                                      {art.vote_count}
                                    </span>
                                  </div>
                                  {art.status === "REJECTED" &&
                                    art.rejection_reason && (
                                      <p className="mt-1 line-clamp-1 text-[11px] text-rose-600">
                                        Lý do: {art.rejection_reason}
                                      </p>
                                    )}
                                </div>
                              </div>
                            </td>

                            <td className="px-4 py-3.5">
                              <div className="font-semibold text-[#0d0c22]">
                                {art.author_name}
                                {art.theme_suggestion && <p className="text-xs text-amber-800">Đề xuất: {art.theme_suggestion}</p>}
                              </div>
                              <div className="mt-0.5 text-[11.5px] text-[#6e6d7a]">
                                {[art.student_id, art.class_name]
                                  .filter(Boolean)
                                  .join(" · ") || "—"}
                              </div>
                            </td>

                            <td className="px-4 py-3.5">
                              {art.event_name ? (
                                <div className="inline-flex items-center gap-1.5 rounded-full bg-[#fdedf3] px-2.5 py-0.5 text-[11px] font-semibold text-[#ea4c89]">
                                  <span className="max-w-[140px] truncate">
                                    {art.event_name}
                                  </span>
                                </div>
                              ) : (
                                <span className="text-[11.5px] text-[#98959f]">
                                  Triển lãm chung
                                </span>
                              )}
                              <div className="mt-1 flex items-center gap-1 text-[12px] text-[#524b63]">
                                <MapPin className="h-3 w-3 text-[#98959f]" />
                                <span>
                                  {art.exhibit_location_note || "Chưa gán vị trí"}
                                  {art.exhibit_code ? ` (${art.exhibit_code})` : ""}
                                </span>
                              </div>
                            </td>

                            <td className="px-4 py-3.5">
                              {renderStatusBadge(art.status)}
                              {art.reviews?.[0] && (
                                <>
                                  <ReviewInfo entry={art.reviews[0]} />
                                  {art.reviews.length > 1 && (
                                    <details className="mt-1 text-[11.5px] text-[#524b63]">
                                      <summary className="cursor-pointer">Lịch sử trước đó ({art.reviews.length - 1})</summary>
                                      {art.reviews.slice(1).map((entry) => (
                                        <ReviewInfo key={entry.id} entry={entry} />
                                      ))}
                                    </details>
                                  )}
                                </>
                              )}
                            </td>

                            <td className="px-4 py-3.5 text-right">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                {art.status === "PENDING" && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => openApproveModal(art)}
                                      className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full bg-emerald-600 px-3 text-[12px] font-semibold text-white transition-colors hover:bg-emerald-700"
                                    >
                                      <Check className="h-3.5 w-3.5" />
                                      <span>Duyệt</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openRejectModal(art)}
                                      className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-3 text-[12px] font-semibold text-rose-700 transition-colors hover:bg-rose-100"
                                    >
                                      <X className="h-3.5 w-3.5" />
                                      <span>Từ chối</span>
                                    </button>
                                  </>
                                )}

                                {art.status === "PUBLISHED" && art.qr_token && (
                                  <button
                                    type="button"
                                    onClick={() => setQrTarget(art)}
                                    title="Xem & tải mã QR"
                                    className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-[#e7e7e9] bg-white px-2.5 text-[12px] font-semibold text-[#0d0c22] hover:bg-[#faf9fb]"
                                  >
                                    <QrCode className="h-3.5 w-3.5 text-[#ea4c89]" />
                                    <span>QR</span>
                                  </button>
                                )}

                                {(art.status === "PUBLISHED" ||
                                  art.status === "DRAFT") && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleTogglePublish(art)}
                                    title={
                                      art.status === "PUBLISHED"
                                        ? "Ẩn khỏi trang chủ"
                                        : "Hiển thị lại"
                                    }
                                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#e7e7e9] text-[#524b63] hover:bg-[#faf9fb] hover:text-[#0d0c22] disabled:opacity-40"
                                  >
                                    {art.status === "PUBLISHED" ? (
                                      <EyeOff className="h-3.5 w-3.5" />
                                    ) : (
                                      <Eye className="h-3.5 w-3.5" />
                                    )}
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => openEditDrawer(art)}
                                  title="Chỉnh sửa & gán vị trí"
                                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#e7e7e9] text-[#524b63] hover:bg-[#faf9fb] hover:text-[#0d0c22]"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>

                                {isAdmin && (
                                  <button
                                    type="button"
                                    onClick={() => setDeletingTarget(art)}
                                    title="Xóa vĩnh viễn"
                                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#e7e7e9] text-[#524b63] hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* =============================================================== */}
        {/* TAB 2: EVENTS (ADMIN ONLY)                                      */}
        {/* =============================================================== */}
        {activeTab === "THEMES" && isAdmin && <AdminThemesPanel themes={themes} artworks={artworks} onRefresh={refreshAll} />}

        {activeTab === "EVENTS" && isAdmin && (
          <AdminEventsPanel
            events={events}
            artworks={artworks}
            onEventsChange={setEvents}
            onOpenEventQr={setQrBatchEvent}
            onNotify={showToast}
          />
        )}

        {/* =============================================================== */}
        {/* TAB 3: TEACHER ROLES (ADMIN ONLY)                               */}
        {/* =============================================================== */}
        {activeTab === "USERS" && isAdmin && (
          <AdminUsersPanel
            users={users}
            onUsersChange={setUsers}
            onNotify={showToast}
          />
        )}
      </main>

      {/* ================================================================= */}
      {/* APPROVE + ASSIGN LOCATION MODAL                                   */}
      {/* ================================================================= */}
      {approvingTarget && (
        <div
          role="dialog"
          aria-modal="true"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !isApproving) {
              setApprovingTarget(null);
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#060318]/55 p-4 backdrop-blur-xs"
        >
          <form
            onSubmit={handleConfirmApprove}
            className="max-h-[90dvh] w-full max-w-[480px] overflow-y-auto rounded-[20px] bg-white shadow-2xl ring-1 ring-black/[0.08]"
          >
            <div className="flex items-center justify-between border-b border-[#e7e7e9] px-6 py-4">
              <h3 className="text-[16px] font-bold text-[#0d0c22]">
                Duyệt tác phẩm & Gán vị trí
              </h3>
              <button
                type="button"
                onClick={() => setApprovingTarget(null)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#524b63] hover:bg-[#f3f3f6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-4 p-6">
              <div className="rounded-xl bg-[#faf9fb] p-3 text-[13px]">
                <div className="font-bold text-[#0d0c22]">
                  {approvingTarget.title}
                </div>
                <div className="mt-0.5 text-[12px] text-[#6e6d7a]">
                  {approvingTarget.author_name}
                  {approvingTarget.class_name
                    ? ` · ${approvingTarget.class_name}`
                    : ""}
                </div>
              </div>
              <ReviewMedia art={approvingTarget} />
              <p className="text-sm">{themes.filter(t=>approvingTarget.theme_ids.includes(t.id)).map(t=>t.name).join(" · ")}</p>
              {approvingTarget.theme_suggestion && (isAdmin && approvingTarget.status==="PENDING" ?
                <ThemeResolution art={approvingTarget} themes={themes} onResolved={refreshAll} /> :
                <p className="text-sm text-amber-800">Đề xuất “{approvingTarget.theme_suggestion}” cần được quản trị viên xử lý trước khi duyệt.</p>)}
              <div>
                <label className="mb-1.5 block text-[12.5px] font-semibold text-[#0d0c22]">
                  Vị trí trưng bày *
                </label>
                <input
                  type="text"
                  required
                  list="exhibit-location-suggestions"
                  value={approveLocation}
                  onChange={(e) => setApproveLocation(e.target.value)}
                  placeholder="VD: Sảnh trưng bày A · Bảng 05"
                  className="h-10 w-full rounded-xl border border-[#e7e7e9] bg-[#faf9fb] px-3 text-[13.5px] text-[#0d0c22] outline-none focus:border-[#0d0c22] focus:bg-white"
                />
                <datalist id="exhibit-location-suggestions">
                  {DEFAULT_LOCATIONS.map((loc) => (
                    <option key={loc} value={loc} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="mb-1.5 block text-[12.5px] font-semibold text-[#0d0c22]">
                  Mã vị trí (tuỳ chọn)
                </label>
                <input
                  type="text"
                  value={approveCode}
                  onChange={(e) => setApproveCode(e.target.value.toUpperCase())}
                  placeholder="VD: A-05"
                  className="h-10 w-full rounded-xl border border-[#e7e7e9] bg-[#faf9fb] px-3 font-mono text-[13px] text-[#0d0c22] outline-none focus:border-[#0d0c22] focus:bg-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setApprovingTarget(null)}
                  className="h-10 cursor-pointer rounded-full border border-[#e7e7e9] px-4 text-[13px] font-semibold text-[#524b63]"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isApproving || !!approvingTarget.theme_suggestion}
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full bg-emerald-600 px-5 text-[13px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {isApproving && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  <span>Duyệt & Mở QR</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ================================================================= */}
      {/* REJECT MODAL                                                      */}
      {/* ================================================================= */}
      {rejectingTarget && (
        <div
          role="dialog"
          aria-modal="true"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !isRejecting) {
              setRejectingTarget(null);
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#060318]/55 p-4 backdrop-blur-xs"
        >
          <form
            onSubmit={handleConfirmReject}
            className="w-full max-w-[440px] overflow-hidden rounded-[20px] bg-white shadow-2xl ring-1 ring-black/[0.08]"
          >
            <div className="flex items-center justify-between border-b border-[#e7e7e9] px-6 py-4">
              <h3 className="text-[16px] font-bold text-[#0d0c22]">
                Từ chối tác phẩm
              </h3>
              <button
                type="button"
                onClick={() => setRejectingTarget(null)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#524b63] hover:bg-[#f3f3f6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-4 p-6">
              <p className="text-[13px] text-[#524b63]">
                Sinh viên sẽ thấy lý do này tại trang{" "}
                <strong>Tác phẩm của tôi</strong> để chỉnh sửa và nộp lại.
              </p>
              <textarea
                rows={3}
                required
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="VD: Ảnh bị mờ hoặc sai chủ đề sự kiện, vui lòng tải ảnh độ phân giải cao hơn..."
                className="w-full rounded-xl border border-[#e7e7e9] bg-[#faf9fb] p-3 text-[13.5px] text-[#0d0c22] outline-none focus:border-[#0d0c22] focus:bg-white"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRejectingTarget(null)}
                  className="h-10 cursor-pointer rounded-full border border-[#e7e7e9] px-4 text-[13px] font-semibold text-[#524b63]"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isRejecting || !rejectReason.trim()}
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full bg-rose-600 px-5 text-[13px] font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                >
                  {isRejecting && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  <span>Xác nhận từ chối</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ================================================================= */}
      {/* DELETE CONFIRM MODAL (ADMIN ONLY)                                 */}
      {/* ================================================================= */}
      {deletingTarget && isAdmin && (
        <div
          role="dialog"
          aria-modal="true"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !isDeleting) {
              setDeletingTarget(null);
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#060318]/55 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-[400px] rounded-[20px] bg-white p-6 shadow-2xl ring-1 ring-black/[0.08]">
            <h3 className="text-[16px] font-bold text-[#0d0c22]">
              Xóa vĩnh viễn tác phẩm?
            </h3>
            <p className="mt-2 text-[13px] leading-relaxed text-[#6e6d7a]">
              Tác phẩm <strong>{deletingTarget.title}</strong> cùng toàn bộ lượt
              bình chọn liên quan sẽ bị xóa vĩnh viễn khỏi Supabase.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingTarget(null)}
                className="h-9 cursor-pointer rounded-full border border-[#e7e7e9] px-4 text-[12.5px] font-semibold text-[#524b63]"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-rose-600 px-4 text-[12.5px] font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {isDeleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Xóa vĩnh viễn</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* CREATE / EDIT ARTWORK DRAWER                                      */}
      {/* ================================================================= */}
      {isDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !isSaving) {
              setIsDrawerOpen(false);
            }
          }}
          className="fixed inset-0 z-50 flex justify-end bg-[#060318]/50 backdrop-blur-xs"
        >
          <div className="flex h-full w-full max-w-[540px] flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#e7e7e9] px-6 py-4">
              <h3 className="text-[16px] font-bold text-[#0d0c22]">
                {editingArtwork ? "Chỉnh sửa tác phẩm" : "Thêm tác phẩm mới"}
              </h3>
              <button
                type="button"
                onClick={() => setIsDrawerOpen(false)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#524b63] hover:bg-[#f3f3f6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleSaveArtwork}
              className="flex-1 space-y-4 overflow-y-auto p-6"
            >
              {formError && (
                <div className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-[13px] font-medium text-rose-700 ring-1 ring-rose-200">
                  {formError}
                </div>
              )}

              <FormatPicker value={form.media_type} onChange={media_type => {
                setFormError(null);
                setForm(f => ({ ...f, media_type }));
              }} />
              {form.media_type === "VIDEO" ? (
                <div className="space-y-2.5">
                  <label className="block text-[12.5px] font-semibold text-[#0d0c22]">
                    Đường dẫn YouTube *
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="url"
                      value={form.youtube_url}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, youtube_url: e.target.value }))
                      }
                      placeholder="https://www.youtube.com/watch?v=..."
                      className="h-10 flex-1 rounded-xl border border-[#e7e7e9] bg-[#faf9fb] px-3 text-[13px] text-[#0d0c22] outline-none focus:border-[#0d0c22] focus:bg-white"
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
                      <span>Lấy video</span>
                    </button>
                  </div>
                  {previewUrl && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={previewUrl}
                      alt="YouTube preview"
                      className="h-44 w-full rounded-xl object-cover ring-1 ring-[#e7e7e9]"
                    />
                  )}
                </div>
              ) : (
                draft.editor
              )}

              <div>
                <label className="mb-1.5 block text-[12.5px] font-semibold text-[#0d0c22]">
                  {form.media_type === "COLLECTION" ? "Tên bộ sưu tập" : "Tên tác phẩm"} *
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, title: e.target.value }))
                  }
                  className="h-10 w-full rounded-xl border border-[#e7e7e9] bg-[#faf9fb] px-3 text-[13.5px] outline-none focus:border-[#0d0c22] focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-[12.5px] font-semibold text-[#0d0c22]">
                    Sinh viên thực hiện *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.author_name}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, author_name: e.target.value }))
                    }
                    className="h-10 w-full rounded-xl border border-[#e7e7e9] bg-[#faf9fb] px-3 text-[13.5px] outline-none focus:border-[#0d0c22] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[12.5px] font-semibold text-[#0d0c22]">
                    MSSV
                  </label>
                  <input
                    type="text"
                    value={form.student_id}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, student_id: e.target.value }))
                    }
                    className="h-10 w-full rounded-xl border border-[#e7e7e9] bg-[#faf9fb] px-3 text-[13px] outline-none focus:border-[#0d0c22] focus:bg-white"
                  />
                </div>
                <div className="col-span-full">
                  {editingArtwork?.theme_suggestion && <p className="mb-2 text-sm text-amber-800">Đề xuất “{editingArtwork.theme_suggestion}”. Chọn chủ đề có sẵn để thay thế hoặc tạo mới trong mục Quản lý chủ đề.</p>}
                  <ThemePicker themes={themes} allowOther={false} value={form.selection}
                    onChange={selection=>setForm(f=>({...f,selection}))} />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[12.5px] font-semibold text-[#0d0c22]">
                  Sự kiện
                </label>
                <select
                  value={form.event_id}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, event_id: e.target.value }))
                  }
                  className="h-10 w-full rounded-xl border border-[#e7e7e9] bg-[#faf9fb] px-3 text-[13px] outline-none focus:border-[#0d0c22] focus:bg-white"
                >
                  <option value="">Triển lãm chung (không gắn sự kiện)</option>
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-[12.5px] font-semibold text-[#0d0c22]">
                    Vị trí trưng bày
                  </label>
                  <input
                    type="text"
                    value={form.exhibit_location_note}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        exhibit_location_note: e.target.value,
                      }))
                    }
                    placeholder="VD: Sảnh A · Bảng 05"
                    className="h-10 w-full rounded-xl border border-[#e7e7e9] bg-[#faf9fb] px-3 text-[13px] outline-none focus:border-[#0d0c22] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[12.5px] font-semibold text-[#0d0c22]">
                    Mã vị trí
                  </label>
                  <input
                    type="text"
                    value={form.exhibit_code}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        exhibit_code: e.target.value.toUpperCase(),
                      }))
                    }
                    placeholder="A-05"
                    className="h-10 w-full rounded-xl border border-[#e7e7e9] bg-[#faf9fb] px-3 font-mono text-[13px] outline-none focus:border-[#0d0c22] focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[12.5px] font-semibold text-[#0d0c22]">
                  Trạng thái
                </label>
                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      status: e.target.value as ArtworkStatus,
                    }))
                  }
                  className="h-10 w-full rounded-xl border border-[#e7e7e9] bg-[#faf9fb] px-3 text-[13px] outline-none focus:border-[#0d0c22] focus:bg-white"
                >
                  {editingArtwork?.status !== "REJECTED" && (
                    <option value="PUBLISHED">Đã duyệt (Hiển thị công khai)</option>
                  )}
                  <option value="PENDING">Chờ duyệt</option>
                  <option value="REJECTED">Bị từ chối</option>
                  {editingArtwork?.status !== "REJECTED" && (
                    <option value="DRAFT">Đang ẩn (Nháp)</option>
                  )}
                </select>
                {form.status === "REJECTED" && editingArtwork?.status !== "REJECTED" && (
                  <label className="mt-3 block text-[12.5px] font-semibold text-[#0d0c22]">
                    Lý do từ chối
                    <textarea
                      required
                      rows={3}
                      value={form.rejection_reason}
                      onChange={(e) => setForm((f) => ({ ...f, rejection_reason: e.target.value }))}
                      className="mt-1.5 block w-full rounded-xl border border-[#e7e7e9] bg-[#faf9fb] p-3 text-[13px] font-normal"
                    />
                  </label>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-[12.5px] font-semibold text-[#0d0c22]">
                  Mô tả ý tưởng
                </label>
                <textarea
                  rows={3}
                  value={form.concept_description}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      concept_description: e.target.value,
                    }))
                  }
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
                  disabled={isSaving}
                  className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-[#0d0c22] px-5 text-[13px] font-semibold text-white hover:bg-[#3a3546] disabled:opacity-50"
                >
                  {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>
                    {editingArtwork ? "Lưu cập nhật" : "Lưu tác phẩm"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Single Artwork QR Code Modal */}
      <ArtworkQrModal artwork={qrTarget} onClose={() => setQrTarget(null)} />

      {/* Bulk Event QR Batch Modal */}
      <EventQrBatchModal
        event={qrBatchEvent}
        onClose={() => setQrBatchEvent(null)}
        onTokensSynced={(synced) => {
          const map = new Map(synced.map((item) => [item.id, item.qr_token]));
          setArtworks((prev) =>
            prev.map((art) => {
              const nextToken = map.get(art.id);
              return nextToken && art.qr_token !== nextToken
                ? { ...art, qr_token: nextToken }
                : art;
            })
          );
        }}
        onNotify={showToast}
      />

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
