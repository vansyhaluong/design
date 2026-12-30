"use client";

import { useClientNow } from "@/hooks/useClientNow";
import { conflictingAuthorNames, normalizeStudentId, studentIdError } from "@/lib/author-identity";
import { AuthorIdentityWarning } from "./AuthorIdentityWarning";

import { GalleryCombobox } from "@/components/shared/GalleryCombobox";
import { GalleryThemeToggle } from "@/components/shared/GalleryThemeToggle";
import { ReviewBell } from "@/components/shared/ReviewBell";

import { FormatPicker, type Format } from "@/components/shared/ArtworkFormatViews";
import { formatOf, useArtworkDraft, ReviewMedia } from "@/components/shared/ArtworkDraft";
import { ThemePicker } from "@/components/submissions/ThemePicker";
import { appliesToDepartment, scopedSelection, readSelection, type Theme, type ThemeSelection } from "@/lib/themes";
import { AdminThemesPanel, ThemeResolution } from "./AdminThemesPanel";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AdminSidebar, sections, type AdminTab } from "./AdminSidebar";
import { AdminDashboard } from "./AdminDashboard";
import { AdminReports } from "./AdminReports";
import styles from "./AdminWorkspace.module.css";
import {
  Check,
  CheckCircle2,
  Clock,
  Database,
  Eye,
  EyeOff,
  GraduationCap,
  Heart,
  History,
  Loader2,
  MapPin,
  Pencil,
  Play,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { appendProject, emptyProject, PROJECT_LABELS, type Project } from "@/lib/project";
import { ProjectFields, ProjectMembers, ProjectInfo } from "@/components/shared/ProjectFields";
import { DepartmentPicker, changeDepartment } from "@/components/shared/DepartmentPicker";
import { AdminDepartments } from "./AdminDepartments";
import { submissionError, type Department } from "@/lib/departments";
import { AdminEventsPanel } from "@/components/admin/AdminEventsPanel";
import { AdminLocationsPanel, LocationSelect } from "./AdminLocationsPanel";
import { AdminUsersPanel } from "@/components/admin/AdminUsersPanel";
import { EventQrBatchModal } from "@/components/admin/EventQrBatchModal";
import { ArtworkQrModal } from "@/components/shared/ArtworkQrModal";
import type {
  AdminArtworkRecord,
  ArtworkStatus,
  AuthUser,
  ExhibitLocation,
  ExhibitionEvent,
  Profile,
} from "@/types/database";

const reviewTime = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  hour: "2-digit", minute: "2-digit",
  day: "2-digit", month: "2-digit", year: "numeric",
});

function ReviewHistoryDialog({ art, onDismiss }: {
  art: AdminArtworkRecord;
  onDismiss: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    const overflow = document.body.style.overflow;
    element.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      element.close();
      document.body.style.overflow = overflow;
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="review-history-heading"
      aria-describedby="review-history-artwork"
      onCancel={onDismiss}
      onClick={(event) => {
        if (event.target === event.currentTarget) onDismiss();
      }}
      className="m-auto w-[calc(100%-1.5rem)] max-w-[480px] overflow-hidden rounded-[20px] bg-white p-0 text-[#0d0c22] shadow-2xl backdrop:bg-black/45"
    >
      <div className="flex max-h-[min(80dvh,640px)] flex-col">
        <div className="flex shrink-0 items-center gap-3 border-b border-[#e7e7e9] py-4 pr-3 pl-4 sm:pl-6">
          <span className="hidden size-10 shrink-0 place-items-center rounded-xl bg-[#fdedf3] text-[#ea4c89] sm:grid">
            <History size={21} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="review-history-heading" className="text-base font-bold">Lịch sử xét duyệt</h2>
            <p id="review-history-artwork" className="mt-1 line-clamp-2 text-[13px] wrap-anywhere text-[#6e6d7a]">{art.title}</p>
          </div>
          <button type="button" aria-label="Đóng lịch sử xét duyệt" onClick={onDismiss}
            className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full text-[#6e6d7a] hover:bg-[#f3f3f6] focus-visible:outline-[#ea4c89]">
            <X size={18} />
          </button>
        </div>
        <ol className="min-h-0 overflow-y-auto overscroll-contain px-4 py-5 sm:p-6">
          {art.reviews?.map((entry) => (
            <li key={entry.id} className="relative pb-6 pl-9 last:pb-0">
              {entry !== art.reviews?.at(-1) && (
                <span aria-hidden="true" className="absolute top-7 bottom-0 left-[13px] border-l border-[#e7e7e9]" />
              )}
              <span className={`absolute top-0 left-0 grid size-7 place-items-center rounded-full ${entry.reason ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"}`}>
                {entry.reason ? <X size={16} /> : <Check size={16} />}
              </span>
              <div className="flex flex-wrap items-center justify-between gap-x-2">
                <strong className={`text-sm leading-7 ${entry.reason ? "text-rose-700" : "text-emerald-700"}`}>{entry.reason ? "Từ chối" : "Đã duyệt"}</strong>
                <time dateTime={entry.reviewed_at} title="Giờ Việt Nam" className="text-xs text-[#6e6d7a] tabular-nums">
                  {reviewTime.format(new Date(entry.reviewed_at))}
                </time>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-[13px] font-semibold wrap-anywhere">{entry.reviewer_name || "Chưa rõ người duyệt"}</span>
                <span className="inline-flex items-center gap-1 rounded-md bg-[#f3f3f6] px-2 py-0.5 text-xs font-medium text-[#524b63]">
                  {entry.reviewer_role === "ADMIN" ? <><ShieldCheck size={14} /> Quản trị viên</>
                    : entry.reviewer_role === "TEACHER" ? <><GraduationCap size={14} /> Giáo viên</>
                    : "Chưa ghi nhận vai trò"}
                </span>
              </div>
              {entry.reason && (
                <p className="mt-2.5 rounded-r-lg border-l-2 border-rose-200 bg-[#faf9fb] px-3 py-2 text-[13px] leading-5 wrap-anywhere whitespace-pre-wrap text-[#524b63]">
                  <span className="mb-0.5 block text-xs font-semibold">Lý do từ chối</span>
                  {entry.reason}
                </p>
              )}
            </li>
          ))}
        </ol>
        <p className="shrink-0 border-t border-[#e7e7e9] px-4 py-3 text-xs text-[#6e6d7a] sm:px-6">
          Vai trò được ghi nhận tại thời điểm xét duyệt
        </p>
      </div>
    </dialog>
  );
}

interface AdminArtworkManagerProps {
  admin: AuthUser;
  initialArtworks: AdminArtworkRecord[];
  initialThemes: Theme[];
  initialEvents: ExhibitionEvent[];
  initialUsers: Profile[];
  initialDepartments: Department[];
  initialLocations: ExhibitLocation[];
}

type StatusFilter = "ALL" | "PENDING" | "PUBLISHED" | "REJECTED" | "HIDDEN";

interface FormState {
  title: string;
  author_name: string;
  student_id: string;
  selection: ThemeSelection;
  department_id: string;
  event_id: string;
  exhibit_location_note: string;
  exhibit_code: string;
  concept_description: string;
  status: ArtworkStatus;
  rejection_reason: string;
  project: Project;
  media_type: Format;
  youtube_url: string;
  image_url: string;
}


const EMPTY_FORM: FormState = {
  title: "",
  author_name: "",
  student_id: "",
  selection: {theme_ids: [], theme_suggestion: null},
  department_id: "",
  event_id: "",
  exhibit_location_note: "",
  exhibit_code: "",
  concept_description: "",
  status: "PUBLISHED",
  rejection_reason: "",
  project: emptyProject,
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
  initialDepartments,
  initialLocations,
}: AdminArtworkManagerProps) {
  const isAdmin = admin.role === "ADMIN";

  const [activeTab, setActiveTab] = useState<AdminTab>(isAdmin ? "OVERVIEW" : "ARTWORKS");
  const [artworks, setArtworks] =
    useState<AdminArtworkRecord[]>(initialArtworks);
  const [themes, setThemes] = useState<Theme[]>(initialThemes);
  const [events, setEvents] = useState<ExhibitionEvent[]>(initialEvents);
  const publicEvents = useMemo(() => events.filter(e => e.is_published), [events]);
  const [departments, setDepartments] = useState(initialDepartments);
  const [locations, setLocations] = useState(initialLocations);
  const [users, setUsers] = useState<Profile[]>(initialUsers);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [departmentFilter,setDepartmentFilter] = useState("ALL");
  const [eventFilter, setEventFilter] = useState<string>("ALL");
  const reviewTime = useClientNow(15000);
  function reviewClosed(art: AdminArtworkRecord) {
    const event = publicEvents.find(e => e.id === art.event_id);
    return event && (reviewTime === null ? event.votingPhase === "ENDED" : reviewTime >= Date.parse(event.voting_ends_at));
  }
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
  const [approveLocation, setApproveLocation] = useState("");
  const [approveCode, setApproveCode] = useState("");
  const [isApproving, setIsApproving] = useState(false);

  // Quick Reject Modal
  const [rejectingTarget, setRejectingTarget] =
    useState<AdminArtworkRecord | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [isRejecting, setIsRejecting] = useState(false);

  // QR Modal
  const [qrTarget, setQrTarget] = useState<AdminArtworkRecord | null>(null);
  const [historyTarget, setHistoryTarget] = useState<AdminArtworkRecord | null>(null);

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


  const scopedArtworks = useMemo(()=>artworks.filter(a=>
    (departmentFilter==="ALL" || (a.department_id ?? "NONE")===departmentFilter) &&
    (eventFilter==="ALL" || (a.event_id ?? "NONE")===eventFilter)
  ),[artworks,departmentFilter,eventFilter]);

  const counts = useMemo(() => {
    let pending = 0;
    let published = 0;
    let rejected = 0;
    let hidden = 0;
    let totalVotes = 0;
    for (const a of scopedArtworks) {
      totalVotes += a.vote_count ?? 0;
      if (a.status === "PENDING") pending += 1;
      else if (a.status === "PUBLISHED") published += 1;
      else if (a.status === "REJECTED") rejected += 1;
      else hidden += 1;
    }
    return {
      total: scopedArtworks.length,
      pending,
      published,
      rejected,
      hidden,
      totalVotes,
    };
  }, [scopedArtworks]);

  const matchingArtworks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedArtworks.filter((a) => {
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
  }, [scopedArtworks, searchQuery, statusFilter]);

  const formatCounts = { ALL: matchingArtworks.length, IMAGE: 0, COLLECTION: 0, VIDEO: 0, PROJECT: 0 };
  for (const art of matchingArtworks) formatCounts[formatOf(art)]++;
  const filteredArtworks = matchingArtworks.filter(art => formatFilter === "ALL" || formatOf(art) === formatFilter);

  async function refreshAll() {
    await loadQueue(true);
  }

  async function loadQueue(announce: boolean) {
    setIsRefreshing(true);
    try {
      const res = await fetch("/api/admin/artworks", { cache: "no-store" });
      const json = (await res.json()) as {
        departments?: Department[];
        artworks?: AdminArtworkRecord[];
        themes?: Theme[];
        events?: ExhibitionEvent[];
        locations?: ExhibitLocation[];
        error?: string;
      };
      if (res.status===403) {
        window.location.replace("/");
        return;
      }
      if (!res.ok) throw new Error(json.error || "Tải lại thất bại.");
      if (json.artworks) {
        setArtworks(json.artworks);
        setApprovingTarget(prev=>prev ? json.artworks?.find(art=>art.id===prev.id) ?? null : null);
      }
      if (json.departments) {
        setDepartments(json.departments);
        if (!isAdmin && !json.departments.some(d=>d.id===departmentFilter)) setDepartmentFilter("ALL");
      }
      if (json.themes) setThemes(json.themes);
      if (json.events) setEvents(json.events);
      if (json.locations) setLocations(json.locations);
      if (announce) showToast("Đã đồng bộ dữ liệu mới nhất.");
      return json.artworks;
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Lỗi đồng bộ dữ liệu.",
        "error"
      );
    } finally {
      setIsRefreshing(false);
    }
  }

  const [eventTarget, setEventTarget] = useState<{id:string} | null>(null);
  useEffect(() => {
    if (!eventTarget || activeTab !== "EVENTS") return;
    const card = document.getElementById("event-" + eventTarget.id);
    if (card) {
      card.focus({ preventScroll: true });
      card.scrollIntoView({ block: "center" });
    }
  }, [eventTarget, activeTab]);

  async function navigateToEvent(id: string, kind: string) {
    if (!await loadQueue(false)) return;
    if (isAdmin && kind !== "REVIEW") {
      setEventTarget({id});
      setActiveTab("EVENTS");
      return;
    }
    setDepartmentFilter("ALL");
    setEventFilter(id);
    setStatusFilter(kind === "REVIEW" ? "PENDING" : "ALL");
    setSearchQuery("");
    setFormatFilter("ALL");
    setActiveTab("ARTWORKS");
    window.scrollTo({ top: 0 });
  }

  async function navigateFromBell(id?: string, resolved?: boolean) {
    const queue = await loadQueue(false);
    if (!queue) return;
    setActiveTab("ARTWORKS");
    if (!id) {
      setStatusFilter("PENDING");
      setSearchQuery("");
      setDepartmentFilter("ALL");
      setEventFilter("ALL");
      setFormatFilter("ALL");
      window.scrollTo({ top: 0 });
      return;
    }
    const art = queue.find(item => item.id === id);
    if (!art) showToast("Tác phẩm này không còn trong danh sách.", "error");
    else if (!resolved && art.status === "PENDING" && reviewClosed(art)) showToast("Đã hết hạn duyệt tác phẩm.", "error");
    else if (!resolved && art.status === "PENDING") openApproveModal(art);
    else if (art.reviews?.length) setHistoryTarget(art);
    else showToast("Tác phẩm này đã được xử lý.");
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
    setApproveLocation(locations.find(place => place.active && place.name === art.exhibit_location_note)?.name ?? "");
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
      event_id: publicEvents[0]?.id ?? "",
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
    const department_id = submissionError(departments, events.find(ev => ev.id === art.event_id)?.department_ids,
        art.department_id ?? "", formatOf(art)) ? "" : art.department_id ?? "";
    setForm({
      title: art.title,
      author_name: art.author_name,
      student_id: art.student_id ?? "",
      selection: scopedSelection(themes, {theme_ids:art.theme_ids,theme_suggestion:null}, department_id),
      department_id,
      event_id: art.event_id ?? "",
      exhibit_location_note: art.exhibit_location_note ?? "",
      exhibit_code: art.exhibit_code ?? "",
      concept_description: art.concept_description ?? "",
      status: art.status,
      rejection_reason: "",
      project: art.project ?? emptyProject,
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
    const studentId = normalizeStudentId(form.student_id);
    const idError = studentIdError(studentId, form.media_type === "PROJECT" || !editingArtwork || Boolean(normalizeStudentId(editingArtwork.student_id)));
    if (idError) {
      setFormError(idError);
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
      fd.set("student_id", studentId);
      const selection = readSelection(form.selection, false);
      for (const id of selection.theme_ids) fd.append("theme_ids",id);
      if (selection.theme_suggestion) fd.set("theme_suggestion",selection.theme_suggestion);
      fd.set("department_id", form.department_id);
      fd.set("event_id", form.event_id);
      fd.set("exhibit_location_note", form.exhibit_location_note.trim());
      fd.set("exhibit_code", form.exhibit_code.trim());
      fd.set("concept_description", form.concept_description.trim());
      fd.set("status", form.status);
      if (form.status === "REJECTED" && editingArtwork?.status !== "REJECTED") {
        fd.set("rejection_reason", form.rejection_reason.trim());
      }
      fd.set("media_type", form.media_type);
      if (form.media_type === "PROJECT") appendProject(fd, form.project);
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
      <SidebarProvider>
        <AdminSidebar user={admin} selected={activeTab} onSelect={tab => { setEventTarget(null); setActiveTab(tab); }}
          counts={{ ARTWORKS: artworks.filter(a=>a.status==="PENDING").length || undefined, THEMES: themes.length, EVENTS: events.length }} />
        <SidebarInset>
          <header className={styles.bar}>
            <div className="flex min-w-0 items-center gap-2">
              <SidebarTrigger />
              <span className="h-5 w-px shrink-0 bg-[#e7e7e9]" />
              <h1 className="truncate pl-1 text-base font-semibold sm:text-lg">
                {isAdmin ? sections[activeTab].label : "Duyệt bài"}
              </h1>
            </div>
            <div className="ml-auto flex shrink-0 items-center gap-1.5">
              <ReviewBell artworks={artworks} onEvent={navigateToEvent} onNavigate={navigateFromBell} onError={showToast} />
              <GalleryThemeToggle />
            </div>
            {activeTab === "ARTWORKS" && (
              <div className={styles.actions}>
                <button
                  type="button"
                  onClick={refreshAll}
                  title="Làm mới"
                  disabled={isRefreshing}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[#e7e7e9] px-3.5 text-[12.5px] font-semibold text-[#524b63] hover:bg-[#faf9fb] disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`}
                  />
                  <span className="sr-only">Làm mới</span>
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
                  disabled={!isAdmin && !departments.length} onClick={openCreateDrawer}
                  title="Thêm tác phẩm"
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[#0d0c22] px-4 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#3a3546]"
                >
                  <Plus className="h-4 w-4" />
                  <span className="max-sm:sr-only">Thêm tác phẩm</span>
                </button>
              </div>
            )}
          </header>
          <div className={styles.workspace}>
        {isAdmin && activeTab === "OVERVIEW" && <AdminDashboard events={publicEvents} departments={departments} />}
        {isAdmin && activeTab === "REPORTS" && <AdminReports events={publicEvents} />}

        {/* =============================================================== */}
        {/* TAB 1: ARTWORKS & MODERATION                                    */}
        {/* =============================================================== */}
        {activeTab === "ARTWORKS" && (
          <div className="space-y-4">
            {!isAdmin && <p className="text-sm text-[var(--subtle)]">
              {departments.length ? "Khoa phụ trách · "+departments.map(d=>d.name).join(" · ") : "Chưa được phân công khoa. Vui lòng liên hệ quản trị viên."}
            </p>}
            <dl className={styles.stats}>
              {[
                { label: "Chờ duyệt", count: counts.pending, icon: Clock, color: "#e99024" },
                { label: "Đã duyệt", count: counts.published, icon: CheckCircle2, color: "#169d78" },
                { label: "Bị từ chối", count: counts.rejected, icon: XCircle, color: "#e15b68" },
                { label: "Lượt bình chọn", count: counts.totalVotes, icon: Heart, color: "#ea4c89" },
              ].map(({ label, count, icon: Icon, color }) => (
                <div key={label}>
                  <dt><Icon size={16} color={color} />{label}</dt>
                  <dd>{count.toLocaleString("vi-VN")}</dd>
                </div>
              ))}
            </dl>

            {/* Filter Controls */}
            <div className={styles.filters}>
              <div className="relative min-w-0">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#6e6d7a]" />
                <input type="search" value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                  aria-label="Tìm tác phẩm, sinh viên, vị trí" placeholder="Tìm kiếm…" title="Tìm theo tác phẩm, sinh viên hoặc vị trí"
                  className="h-10 w-full rounded-full border border-[#e7e7e9] bg-[#faf9fb] pr-3 pl-9 text-[13px] text-[#0d0c22] outline-none focus:border-[#ea4c89] sm:h-9" />
              </div>
              <GalleryCombobox label="Lọc theo sự kiện" variant="filter"
                value={eventFilter} onChange={setEventFilter}
                options={[
                  { value: "ALL", label: "Tất cả sự kiện" },
                  { value: "NONE", label: "Chưa gắn sự kiện" },
                  ...publicEvents.map(ev => ({ value: ev.id, label: ev.name })),
                ]}
              />
              <GalleryCombobox label="Lọc theo khoa" variant="filter" value={departmentFilter} onChange={setDepartmentFilter}
                options={[
                  {value:"ALL",label:"Tất cả khoa"},
                  ...departments.map(d=>({value:d.id,label:d.name})),
                  ...(isAdmin && artworks.some(a=>!a.department_id) ? [{value:"NONE",label:"Chưa gắn khoa"}] : []),
                ]}/>
              <GalleryCombobox label="Lọc theo trạng thái" variant="filter"
                value={statusFilter} onChange={value => setStatusFilter(value as StatusFilter)}
                options={[
                  { value: "ALL", label: `Trạng thái (${counts.total})` },
                  { value: "PENDING", label: `Chờ duyệt (${counts.pending})` },
                  { value: "PUBLISHED", label: `Đã duyệt (${counts.published})` },
                  { value: "REJECTED", label: `Từ chối (${counts.rejected})` },
                  { value: "HIDDEN", label: `Đang ẩn (${counts.hidden})` },
                ]} />
              <GalleryCombobox label="Lọc theo định dạng" variant="filter"
                value={formatFilter} onChange={value => setFormatFilter(value as Format | "ALL")}
                options={[
                  { value: "ALL", label: `Định dạng (${formatCounts.ALL})` },
                  { value: "IMAGE", label: `Ảnh đơn (${formatCounts.IMAGE})` },
                  { value: "COLLECTION", label: `Bộ sưu tập (${formatCounts.COLLECTION})` },
                  { value: "VIDEO", label: `Video (${formatCounts.VIDEO})` },
                  { value: "PROJECT", label: `Dự án (${formatCounts.PROJECT})` },
                ]} />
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

            </div>
            {filteredArtworks.length === 0 ? (
              <div className="rounded-[20px] border border-dashed border-[#e7e7e9] bg-[#faf9fb] px-6 py-14 text-center">
                <p className="text-[14px] font-semibold text-[#0d0c22]">
                  Không có tác phẩm nào phù hợp bộ lọc hiện tại.
                </p>
              </div>
            ) : (
              <div className="overflow-hidden rounded-[18px] border border-[#e7e7e9] bg-white">
                <div className="overflow-x-auto">
                  <table className={styles.artworks}>
                    <thead>
                      <tr className="border-b border-[#e7e7e9] bg-[#faf9fb] text-[11.5px] font-semibold text-[#6e6d7a]">
                        <th className="px-4 py-3">Tác phẩm</th>
                        <th className="px-4 py-3">Sinh viên</th>
                        <th className="px-4 py-3">Sự kiện & Vị trí</th>
                        <th className="hidden px-4 py-3 md:table-cell">Trạng thái</th>
                        <th className="px-4 py-3 text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f3f3f6] text-[13px]">
                      {filteredArtworks.map((art) => {
                        const isBusy = Boolean(togglingIds[art.id]);
                        const status = (
                          <div className="inline-flex items-center gap-1 whitespace-nowrap">
                            {renderStatusBadge(art.status)}
                            {!!art.reviews?.length && (
                              <button
                                type="button"
                                aria-label={`Xem lịch sử xét duyệt của ${art.title}`}
                                aria-haspopup="dialog"
                                title="Lịch sử xét duyệt"
                                onClick={() => setHistoryTarget(art)}
                                className="grid size-10 cursor-pointer place-items-center rounded-full text-[#6e6d7a] transition-colors hover:bg-[#fdedf3] hover:text-[#ea4c89] focus-visible:outline-[#ea4c89] md:size-8"
                              >
                                <History size={16} />
                              </button>
                            )}
                          </div>
                        );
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
                                <div className="min-w-0 max-w-[clamp(158px,18cqw,260px)]">
                                  <div className="truncate font-bold text-[#0d0c22]">
                                    {art.title}
                                  </div>
                                  <div className="mt-0.5 flex items-center gap-2 text-[11.5px] text-[#6e6d7a]">
                                    <span>
                                      {art.project ? PROJECT_LABELS[art.project.kind] + " · " + (art.project.members.length+1) + " thành viên" : art.media_type === "VIDEO"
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
                                  <div className={styles.mobileStatus}>{status}</div>
                                  {art.status === "REJECTED" && !art.reviews?.length &&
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
                                {[art.student_id, departments.find(d => d.id === art.department_id)?.name, art.class_name]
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

                            <td className="px-4 py-3.5">{status}</td>

                            <td className="px-4 py-3.5 text-right">
                              <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                {art.status === "PENDING" && (
                                  <>
                                    <button
                                      type="button"
                                      disabled={reviewClosed(art)}
                                      onClick={() => openApproveModal(art)}
                                      className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full disabled:opacity-60 disabled:cursor-not-allowed bg-emerald-600 px-3 text-[12px] font-semibold text-white transition-colors hover:bg-emerald-700"
                                    >
                                      <Check className="h-3.5 w-3.5" />
                                      <span>{reviewClosed(art) ? "Hết hạn duyệt" : "Duyệt"}</span>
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
        {activeTab === "DEPARTMENTS" && isAdmin && (
          <AdminDepartments items={departments} onSave={item => {
            setDepartments(prev => [...prev.filter(d => d.id !== item.id), item].sort((a,b) => a.name.localeCompare(b.name, "vi")));
          }} />
        )}
        {activeTab === "LOCATIONS" && isAdmin && (
          <AdminLocationsPanel locations={locations} artworks={artworks} onSaved={(place, removed) => {
            const previous = locations.find(item => item.id === place.id);
            const next = locations.filter(item => item.id !== place.id);
            if (!removed) next.push(place);
            setLocations(next.sort((a, b) => a.name.localeCompare(b.name, "vi")));
            if (previous && !removed && previous.name !== place.name) {
              setArtworks(items => items.map(art => art.exhibit_location_note === previous.name
                ? { ...art, exhibit_location_note: place.name } : art));
            }
            showToast(removed ? "Đã xóa nơi trưng bày." : "Đã lưu nơi trưng bày.");
          }} />
        )}
        {activeTab === "THEMES" && isAdmin && <AdminThemesPanel departments={departments} themes={themes} artworks={artworks} onRefresh={refreshAll} />}

        {activeTab === "EVENTS" && isAdmin && (
          <AdminEventsPanel
            departments={departments}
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
            departments={departments} users={users}
            onUsersChange={setUsers}
            onNotify={showToast}
          />
        )}
          </div>
        </SidebarInset>
      </SidebarProvider>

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
              <AuthorIdentityWarning studentId={normalizeStudentId(approvingTarget.student_id)}
                currentName={approvingTarget.author_name}
                otherNames={conflictingAuthorNames(artworks,approvingTarget)} />
              <ReviewMedia art={approvingTarget} />
              <ProjectInfo art={approvingTarget} />
              <p className="text-sm">{themes.filter(t=>approvingTarget.theme_ids.includes(t.id)).map(t=>t.name).join(" · ")}</p>
              {approvingTarget.theme_suggestion && (isAdmin && approvingTarget.status==="PENDING" ?
                <ThemeResolution departments={departments} art={approvingTarget} themes={themes} onResolved={refreshAll} /> :
                <p className="text-sm text-amber-800">Đề xuất “{approvingTarget.theme_suggestion}” cần được quản trị viên xử lý trước khi duyệt.</p>)}
              <LocationSelect locations={locations} value={approveLocation} onChange={setApproveLocation} required />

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

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={isApproving}
                  onClick={() => {
                    setApprovingTarget(null);
                    openRejectModal(approvingTarget);
                  }}
                  className="mr-auto h-10 cursor-pointer rounded-full px-3 text-[13px] font-semibold text-rose-700 hover:bg-rose-50"
                >
                  Từ chối
                </button>
                <button
                  type="button"
                  onClick={() => setApprovingTarget(null)}
                  className="h-10 cursor-pointer rounded-full border border-[#e7e7e9] px-4 text-[13px] font-semibold text-[#524b63]"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isApproving || !!approvingTarget.theme_suggestion || !approveLocation}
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
                {form.media_type === "PROJECT" ? (editingArtwork ? "Chỉnh sửa dự án" : "Thêm dự án") : editingArtwork ? "Chỉnh sửa tác phẩm" : "Thêm tác phẩm mới"}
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

              <div className={departments.length ? "grid min-w-0 gap-3 sm:grid-cols-2" : ""}>
                <div>
                  <label className="mb-1 block text-[12.5px] font-semibold text-[#0d0c22]">
                    Sự kiện{form.media_type === "PROJECT" && " *"}
                  </label>
                  <GalleryCombobox label="Sự kiện" required={form.media_type === "PROJECT"} value={form.event_id}
                    onChange={event_id => setForm(f => ({ ...f, event_id, ...changeDepartment(departments, themes, events.find(ev => ev.id === event_id)?.department_ids, f.department_id, f) }))}
                    options={[
                      { value: "", label: "Triển lãm chung (không gắn sự kiện)" },
                      ...publicEvents.map(ev => ({ value: ev.id, label: ev.name })),
                    ]}
                  />
                </div>

                <DepartmentPicker items={departments} scope={events.find(e => e.id === form.event_id)?.department_ids} value={form.department_id}
                  onChange={id => setForm(f => ({ ...f, ...changeDepartment(departments, themes, events.find(e => e.id === f.event_id)?.department_ids, id, f) }))} />
              </div>
              {!departments.length && isAdmin && <p className="text-xs text-[#6e6d7a]">Để nhận Website hoặc App, hãy thêm khoa và bật Dự án công nghệ trong Quản lý khoa.</p>}
              <FormatPicker allowed={departments.find(d => d.id === form.department_id)?.forms} value={form.media_type} onChange={media_type => {
                setFormError(null);
                setForm(f => ({ ...f, media_type }));
              }} />
              {editingArtwork?.project && form.media_type !== "PROJECT" && <p className="text-sm text-amber-800">Khi đổi hình thức và lưu, thông tin dự án và thành viên sẽ bị xóa.</p>}
              {form.media_type === "PROJECT" && <ProjectFields value={form.project}
                onChange={project => setForm(f => ({...f,project}))} />}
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
                  {form.media_type === "PROJECT" ? "Tên dự án" : form.media_type === "COLLECTION" ? "Tên bộ sưu tập" : "Tên tác phẩm"} *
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
                    {form.media_type === "PROJECT" ? "Người đại diện" : "Sinh viên thực hiện"} *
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
                    MSSV{form.media_type === "PROJECT" || !editingArtwork || normalizeStudentId(editingArtwork.student_id) ? " *" : " (bài cũ)"}
                  </label>
                  <input
                    type="text"
                    value={form.student_id}
                    required={form.media_type === "PROJECT" || !editingArtwork || Boolean(normalizeStudentId(editingArtwork.student_id))}
                    onBlur={()=>setForm(f=>({...f,student_id:normalizeStudentId(f.student_id)}))}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, student_id: e.target.value }))
                    }
                    className="h-10 w-full rounded-xl border border-[#e7e7e9] bg-[#faf9fb] px-3 text-[13px] outline-none focus:border-[#0d0c22] focus:bg-white"
                  />
                </div>
                <div className="col-span-full">
                  <AuthorIdentityWarning studentId={normalizeStudentId(form.student_id)}
                    currentName={form.author_name}
                    otherNames={conflictingAuthorNames(artworks,{...form,id:editingArtwork?.id})} />
                </div>
              </div>

              <div className="min-w-0">
                {editingArtwork?.theme_suggestion && <p className="mb-2 text-sm text-amber-800">Đề xuất “{editingArtwork.theme_suggestion}”. Chọn chủ đề có sẵn để thay thế hoặc tạo mới trong mục Quản lý chủ đề.</p>}
                <ThemePicker themes={themes.filter(t => appliesToDepartment(t,form.department_id))} allowOther={false} value={form.selection}
                  onChange={selection=>setForm(f=>({...f,selection}))} />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <LocationSelect
                    locations={locations}
                    required={editingArtwork?.status === "PENDING" && form.status === "PUBLISHED"}
                    value={form.exhibit_location_note}
                    onChange={name => setForm(f => ({ ...f, exhibit_location_note: name }))}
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
                <GalleryCombobox label="Trạng thái" value={form.status}
                  onChange={status => setForm(f => ({ ...f, status: status as ArtworkStatus }))}
                  options={[
                    { value: "PUBLISHED", label: "Đã duyệt (Hiển thị công khai)" },
                    { value: "PENDING", label: "Chờ duyệt" },
                    { value: "REJECTED", label: "Bị từ chối" },
                    { value: "DRAFT", label: "Đang ẩn (Nháp)" },
                  ].filter(({ value }) => editingArtwork?.status !== "REJECTED" || ["PENDING", "REJECTED"].includes(value))}
                />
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
                  {form.media_type === "PROJECT" ? "Mô tả dự án *" : "Mô tả ý tưởng"}
                </label>
                <textarea
                  rows={3}
                  required={form.media_type === "PROJECT"}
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

              {form.media_type === "PROJECT" && <ProjectMembers value={form.project}
                onChange={project => setForm(f => ({...f,project}))} />}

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
                    {editingArtwork ? "Lưu cập nhật" : form.media_type === "PROJECT" ? "Lưu dự án" : "Lưu tác phẩm"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {historyTarget && (
        <ReviewHistoryDialog art={historyTarget} onDismiss={() => setHistoryTarget(null)} />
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
