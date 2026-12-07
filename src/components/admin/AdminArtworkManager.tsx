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
import {
  ArrowLeft,
  Check,
  Database,
  Eye,
  EyeOff,
  Heart,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Trophy,
  UploadCloud,
  X,
} from "lucide-react";
import type {
  AdminArtworkRecord,
  ArtworkStatus,
  AuthUser,
  Course,
} from "@/types/database";

interface AdminArtworkManagerProps {
  admin: AuthUser;
  initialArtworks: AdminArtworkRecord[];
  initialCourses: Course[];
}

type StatusFilter = "ALL" | "PUBLISHED" | "HIDDEN";

interface FormState {
  title: string;
  author_name: string;
  class_name: string;
  student_id: string;
  course_name: string;
  exhibit_location_note: string;
  concept_description: string;
  status: ArtworkStatus;
  image_url: string;
}

const DEFAULT_CATEGORIES = [
  "Poster & Typography",
  "In ấn & Nghệ thuật",
  "Thiết kế Biên tập",
  "Nhiếp ảnh Nghệ thuật",
  "Nhận diện Thương hiệu",
  "Đồ họa Chuyển động",
];

const DEFAULT_LOCATIONS = [
  "Sảnh trưng bày A",
  "Phòng triển lãm B2",
  "Studio Đồ họa C1",
  "Khu trưng bày ngoài trời",
];

const EMPTY_FORM: FormState = {
  title: "",
  author_name: "",
  class_name: "",
  student_id: "",
  course_name: DEFAULT_CATEGORIES[0],
  exhibit_location_note: DEFAULT_LOCATIONS[0],
  concept_description: "",
  status: "PUBLISHED",
  image_url: "",
};

export function AdminArtworkManager({
  admin,
  initialArtworks,
  initialCourses,
}: AdminArtworkManagerProps) {
  const [artworks, setArtworks] =
    useState<AdminArtworkRecord[]>(initialArtworks);
  const [courses, setCourses] = useState<Course[]>(initialCourses);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [togglingIds, setTogglingIds] = useState<Record<string, boolean>>({});
  const [deletingTarget, setDeletingTarget] =
    useState<AdminArtworkRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Create / Edit Slide-Over Drawer State
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [editingArtwork, setEditingArtwork] =
    useState<AdminArtworkRecord | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Floating Toast
  const [toast, setToast] = useState<{
    message: string;
    tone: "ok" | "error";
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const notify = useCallback(
    (message: string, tone: "ok" | "error" = "ok") => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      setToast({ message, tone });
      toastTimerRef.current = window.setTimeout(() => setToast(null), 2800);
    },
    []
  );

  // Cleanup blob preview URL
  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  // Escape closes drawer/delete modal
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (deletingTarget && !isDeleting) setDeletingTarget(null);
        else if (isDrawerOpen && !isSaving) setIsDrawerOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [deletingTarget, isDeleting, isDrawerOpen, isSaving]);

  const categoryOptions = useMemo(() => {
    const set = new Set<string>(DEFAULT_CATEGORIES);
    for (const c of courses) set.add(c.name);
    for (const a of artworks) {
      if (a.course_name) set.add(a.course_name);
    }
    return Array.from(set);
  }, [courses, artworks]);

  const stats = useMemo(() => {
    let published = 0;
    let hidden = 0;
    let totalVotes = 0;
    for (const item of artworks) {
      if (item.status === "PUBLISHED") published += 1;
      else hidden += 1;
      totalVotes += item.vote_count ?? 0;
    }
    return {
      total: artworks.length,
      published,
      hidden,
      totalVotes,
    };
  }, [artworks]);

  const filteredArtworks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return artworks.filter((item) => {
      if (statusFilter === "PUBLISHED" && item.status !== "PUBLISHED") {
        return false;
      }
      if (statusFilter === "HIDDEN" && item.status === "PUBLISHED") {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.author_name.toLowerCase().includes(q) ||
        (item.class_name?.toLowerCase().includes(q) ?? false) ||
        (item.course_name?.toLowerCase().includes(q) ?? false) ||
        (item.exhibit_location_note?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [artworks, searchQuery, statusFilter]);

  async function refreshFromServer(silent = false) {
    setIsRefreshing(true);
    try {
      const res = await fetch("/api/admin/artworks", { cache: "no-store" });
      const json = (await res.json()) as {
        artworks?: AdminArtworkRecord[];
        courses?: Course[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || "Không thể tải danh sách tác phẩm.");
      }
      setArtworks(json.artworks ?? []);
      if (json.courses) setCourses(json.courses);
      if (!silent) notify("Đã đồng bộ dữ liệu mới nhất từ Supabase.");
    } catch (err) {
      notify(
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
        insertedCount?: number;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || "Không thể nạp dữ liệu mẫu.");
      }
      await refreshFromServer(true);
      notify(`Đã nạp ${json.insertedCount ?? 0} tác phẩm mẫu vào Supabase.`);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Lỗi khi nạp dữ liệu mẫu.",
        "error"
      );
    } finally {
      setIsSeeding(false);
    }
  }

  function openCreateDrawer() {
    setEditingArtwork(null);
    setForm(EMPTY_FORM);
    setSelectedFile(null);
    setPreviewUrl(null);
    setFormError(null);
    setIsDrawerOpen(true);
  }

  function openEditDrawer(item: AdminArtworkRecord) {
    setEditingArtwork(item);
    setForm({
      title: item.title,
      author_name: item.author_name,
      class_name: item.class_name ?? "",
      student_id: item.student_id ?? "",
      course_name: item.course_name ?? DEFAULT_CATEGORIES[0],
      exhibit_location_note: item.exhibit_location_note ?? DEFAULT_LOCATIONS[0],
      concept_description: item.concept_description ?? "",
      status: item.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT",
      image_url: item.cover_image_url,
    });
    setSelectedFile(null);
    setPreviewUrl(item.cover_thumb_url || item.cover_image_url);
    setFormError(null);
    setIsDrawerOpen(true);
  }

  function handleSelectImageFile(file: File | null) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setFormError("Vui lòng chọn tệp hình ảnh (JPG, PNG, WebP hoặc AVIF).");
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setFormError("Dung lượng ảnh vượt quá 15MB.");
      return;
    }
    setFormError(null);
    setSelectedFile(file);
    const nextUrl = URL.createObjectURL(file);
    setPreviewUrl((prev) => {
      if (prev && prev.startsWith("blob:")) URL.revokeObjectURL(prev);
      return nextUrl;
    });
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0] ?? null;
    handleSelectImageFile(file);
  }

  async function handleSaveArtwork(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!form.title.trim()) {
      setFormError("Vui lòng nhập tên tác phẩm.");
      return;
    }
    if (!form.author_name.trim()) {
      setFormError("Vui lòng nhập tên sinh viên thực hiện.");
      return;
    }
    if (!editingArtwork && !selectedFile && !form.image_url.trim()) {
      setFormError("Vui lòng chọn ảnh tải lên (hoặc dán đường dẫn ảnh).");
      return;
    }

    setIsSaving(true);
    try {
      const fd = new FormData();
      fd.set("title", form.title.trim());
      fd.set("author_name", form.author_name.trim());
      fd.set("class_name", form.class_name.trim());
      fd.set("student_id", form.student_id.trim());
      fd.set("course_name", form.course_name.trim());
      fd.set("exhibit_location_note", form.exhibit_location_note.trim());
      fd.set("concept_description", form.concept_description.trim());
      fd.set("status", form.status);
      fd.set("exhibit_mode", "EXHIBITED");

      if (selectedFile) {
        fd.set("image", selectedFile);
      } else if (form.image_url.trim()) {
        fd.set("image_url", form.image_url.trim());
      }

      const url = editingArtwork
        ? `/api/admin/artworks/${editingArtwork.id}`
        : "/api/admin/artworks";
      const method = editingArtwork ? "PATCH" : "POST";

      const res = await fetch(url, { method, body: fd });
      const json = (await res.json()) as {
        artwork?: AdminArtworkRecord;
        error?: string;
      };

      if (!res.ok || !json.artwork) {
        throw new Error(json.error || "Lưu tác phẩm thất bại.");
      }

      const saved = json.artwork;
      setArtworks((prev) => {
        if (editingArtwork) {
          return prev.map((a) => (a.id === saved.id ? saved : a));
        }
        return [saved, ...prev];
      });

      setIsDrawerOpen(false);
      notify(
        editingArtwork
          ? `Đã cập nhật "${saved.title}".`
          : `Đã đăng "${saved.title}" lên triển lãm.`
      );
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Đã có lỗi xảy ra khi lưu."
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleToggleStatus(item: AdminArtworkRecord) {
    const nextStatus: ArtworkStatus =
      item.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";

    setTogglingIds((prev) => ({ ...prev, [item.id]: true }));
    // Optimistic UI update
    setArtworks((prev) =>
      prev.map((a) => (a.id === item.id ? { ...a, status: nextStatus } : a))
    );

    try {
      const res = await fetch(`/api/admin/artworks/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = (await res.json()) as {
        artwork?: AdminArtworkRecord;
        error?: string;
      };

      if (!res.ok || !json.artwork) {
        throw new Error(json.error || "Không thể đổi trạng thái.");
      }

      setArtworks((prev) =>
        prev.map((a) => (a.id === item.id ? json.artwork! : a))
      );
      notify(
        nextStatus === "PUBLISHED"
          ? `Đã hiển thị "${item.title}" trên triển lãm.`
          : `Đã ẩn "${item.title}" khỏi triển lãm.`
      );
    } catch (err) {
      // Revert on failure
      setArtworks((prev) =>
        prev.map((a) => (a.id === item.id ? { ...a, status: item.status } : a))
      );
      notify(
        err instanceof Error ? err.message : "Lỗi khi cập nhật trạng thái.",
        "error"
      );
    } finally {
      setTogglingIds((prev) => {
        const next = { ...prev };
        delete next[item.id];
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
      if (!res.ok) {
        throw new Error(json.error || "Xóa tác phẩm thất bại.");
      }
      const deletedTitle = deletingTarget.title;
      setArtworks((prev) => prev.filter((a) => a.id !== deletingTarget.id));
      setDeletingTarget(null);
      notify(`Đã xóa "${deletedTitle}".`);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Lỗi khi xóa tác phẩm.",
        "error"
      );
    } finally {
      setIsDeleting(false);
    }
  }

  const adminName = admin.full_name || admin.email;
  const adminInitial = adminName.charAt(0).toUpperCase();

  return (
    <div className="gallery-surface min-h-screen bg-white text-[#1F242D] selection:bg-[#FFE4E6] selection:text-[#9F1239]">
      {/* ================================================================= */}
      {/* STICKY EDITORIAL STUDIO HEADER                                    */}
      {/* ================================================================= */}
      <header className="sticky top-0 z-30 border-b border-[#F0F1F4] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-[68px] max-w-[1320px] items-center justify-between gap-4 px-5 sm:px-8">
          <div className="flex items-center gap-3.5 min-w-0">
            <Link
              href="/"
              className="brand-display text-[21px] font-normal leading-none tracking-[0.01em] text-[#111318]"
            >
              Đồ Họa TDC
            </Link>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FAFBFD] px-2.5 py-1 text-[11.5px] font-semibold text-[#5B6270] ring-1 ring-black/[0.06]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#EF4444]" />
              Quản trị tác phẩm
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <Link
              href="/"
              className="hidden h-9 items-center gap-1.5 rounded-full bg-[#F5F6F8] px-3.5 text-[12.5px] font-medium text-[#23272F] transition-colors hover:bg-[#EAECEF] md:inline-flex"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Trang chủ</span>
            </Link>

            <Link
              href="/ranking"
              className="hidden h-9 items-center gap-1.5 rounded-full bg-[#F5F6F8] px-3.5 text-[12.5px] font-medium text-[#23272F] transition-colors hover:bg-[#EAECEF] md:inline-flex"
            >
              <Trophy className="h-3.5 w-3.5 text-[#EF4444]" />
              <span>Bảng Xếp hạng</span>
            </Link>

            <button
              type="button"
              onClick={openCreateDrawer}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[#181B22] px-4 text-[12.5px] font-semibold text-white transition-all hover:bg-[#2B303C] active:scale-[0.98]"
            >
              <Plus className="h-4 w-4" />
              <span>Thêm tác phẩm</span>
            </button>

            {/* Logged-in Admin Identity */}
            <div
              title={`${adminName} (${admin.email})`}
              className="hidden items-center gap-2 rounded-full bg-[#FAFBFD] py-1 pr-3 pl-1 ring-1 ring-black/[0.06] lg:flex"
            >
              {admin.avatar_url ? (
                <img
                  src={admin.avatar_url}
                  alt={adminName}
                  referrerPolicy="no-referrer"
                  className="h-7 w-7 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#181B22] text-[11px] font-semibold text-white">
                  {adminInitial}
                </div>
              )}
              <span className="max-w-[120px] truncate text-[12px] font-medium text-[#23272F]">
                {adminName}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* ================================================================= */}
      {/* MAIN CONTENT AREA                                                 */}
      {/* ================================================================= */}
      <main className="mx-auto max-w-[1320px] px-5 pt-8 pb-16 sm:px-8">
        {/* Title & Quiet Metric Strip */}
        <div className="flex flex-col justify-between gap-6 border-b border-[#F0F1F4] pb-7 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-[24px] font-semibold tracking-[-0.02em] text-[#14161B]">
              Quản lý Tác phẩm
            </h1>
            <p className="mt-1 text-[13.5px] text-[#7E8594]">
              Tải ảnh poster lên Supabase, chỉnh sửa thông tin và bật/tắt hiển
              thị trực tiếp lên phòng trưng bày &amp; Tháp Xếp hạng 3D.
            </p>
          </div>

          <dl className="flex flex-wrap items-center gap-6 text-[13px]">
            <div>
              <dt className="text-[11.5px] font-medium text-[#98A0AE]">
                Tổng tác phẩm
              </dt>
              <dd className="mt-0.5 text-[20px] font-semibold tabular-nums text-[#14161B]">
                {stats.total}
              </dd>
            </div>
            <div className="h-8 w-px bg-[#ECEEF2]" aria-hidden="true" />
            <div>
              <dt className="text-[11.5px] font-medium text-[#98A0AE]">
                Đang hiển thị
              </dt>
              <dd className="mt-0.5 text-[20px] font-semibold tabular-nums text-emerald-600">
                {stats.published}
              </dd>
            </div>
            <div className="h-8 w-px bg-[#ECEEF2]" aria-hidden="true" />
            <div>
              <dt className="text-[11.5px] font-medium text-[#98A0AE]">
                Đang ẩn / Nháp
              </dt>
              <dd className="mt-0.5 text-[20px] font-semibold tabular-nums text-[#6B7280]">
                {stats.hidden}
              </dd>
            </div>
            <div className="h-8 w-px bg-[#ECEEF2]" aria-hidden="true" />
            <div>
              <dt className="text-[11.5px] font-medium text-[#98A0AE]">
                Tổng bình chọn
              </dt>
              <dd className="mt-0.5 text-[20px] font-semibold tabular-nums text-[#EF4444]">
                {stats.totalVotes.toLocaleString("vi-VN")}
              </dd>
            </div>
          </dl>
        </div>

        {/* Search + Filter Toolbar */}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#A0A8B6]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm tên tác phẩm, sinh viên, lớp, hạng mục..."
              className="h-10 w-full rounded-full bg-[#F5F6F8] pr-9 pl-10 text-[13px] text-[#1F242D] placeholder:text-[#A0A8B6] transition-colors focus:bg-[#EEF0F4] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Xóa tìm kiếm"
                className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer text-[#98A0AE] hover:text-[#181B22]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-full bg-[#F5F6F8] p-1">
              {(
                [
                  { id: "ALL", label: `Tất cả (${stats.total})` },
                  { id: "PUBLISHED", label: `Đang hiển thị (${stats.published})` },
                  { id: "HIDDEN", label: `Đang ẩn (${stats.hidden})` },
                ] as const
              ).map((tab) => {
                const active = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={`cursor-pointer rounded-full px-3 py-1.5 text-[12px] tabular-nums transition-all ${
                      active
                        ? "bg-white font-semibold text-[#181B22] shadow-xs"
                        : "font-medium text-[#6B7280] hover:text-[#181B22]"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => refreshFromServer(false)}
              disabled={isRefreshing}
              title="Đồng bộ lại từ Supabase"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#F5F6F8] text-[#5B6270] transition-colors hover:bg-[#EAECEF] hover:text-[#181B22] disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`}
              />
            </button>
          </div>
        </div>

        {/* =============================================================== */}
        {/* ARTWORKS LIST / EMPTY STATE                                     */}
        {/* =============================================================== */}
        {artworks.length === 0 ? (
          <div className="mt-10 flex flex-col items-center justify-center rounded-[20px] border border-dashed border-[#DFE3EA] bg-[#FAFBFD] px-6 py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#181B22] shadow-xs ring-1 ring-black/[0.06]">
              <ImagePlus className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-[17px] font-semibold text-[#14161B]">
              Cơ sở dữ liệu Supabase chưa có tác phẩm nào
            </h2>
            <p className="mt-1.5 max-w-md text-[13px] leading-relaxed text-[#7E8594]">
              Trang chủ và Tháp 3D hiện đang hiển thị bộ sưu tập mẫu tạm thời.
              Bạn có thể tải tác phẩm thật lên ngay hoặc nạp nhanh 10 tác phẩm
              mẫu hiện tại vào Supabase để bắt đầu quản lý.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={openCreateDrawer}
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full bg-[#181B22] px-5 text-[13px] font-semibold text-white transition hover:bg-[#2B303C]"
              >
                <Plus className="h-4 w-4" />
                <span>Thêm tác phẩm mới</span>
              </button>
              <button
                type="button"
                onClick={handleSeedCurated}
                disabled={isSeeding}
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full bg-white px-5 text-[13px] font-medium text-[#1F242D] ring-1 ring-black/[0.08] transition hover:bg-[#F5F6F8] disabled:opacity-60"
              >
                {isSeeding ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Database className="h-4 w-4 text-[#5B6270]" />
                )}
                <span>
                  {isSeeding
                    ? "Đang nạp vào Supabase..."
                    : "Nạp 10 tác phẩm mẫu vào Supabase"}
                </span>
              </button>
            </div>
          </div>
        ) : filteredArtworks.length === 0 ? (
          <div className="mt-10 rounded-2xl bg-[#FAFBFD] py-14 text-center ring-1 ring-black/[0.045]">
            <p className="text-[14px] font-medium text-[#23272F]">
              Không tìm thấy tác phẩm nào phù hợp.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setStatusFilter("ALL");
              }}
              className="mt-3 cursor-pointer rounded-full bg-white px-4 py-1.5 text-[12px] font-medium text-[#5B6270] ring-1 ring-black/[0.07] hover:text-[#181B22]"
            >
              Xóa bộ lọc
            </button>
          </div>
        ) : (
          <div className="mt-6 overflow-hidden rounded-[18px] bg-white ring-1 ring-black/[0.06]">
            {/* Subtle Table Header (Desktop) */}
            <div className="hidden grid-cols-12 items-center gap-4 border-b border-[#F0F1F4] bg-[#FAFBFD] px-5 py-3 text-[11.5px] font-semibold text-[#7E8594] md:grid">
              <div className="col-span-5">Tác phẩm &amp; Tác giả</div>
              <div className="col-span-3">Hạng mục &amp; Khu vực</div>
              <div className="col-span-1 text-center">Bình chọn</div>
              <div className="col-span-2 text-center">Trạng thái</div>
              <div className="col-span-1 text-right">Thao tác</div>
            </div>

            <div className="divide-y divide-[#F1F2F5]">
              {filteredArtworks.map((item) => {
                const isPublished = item.status === "PUBLISHED";
                const isToggling = Boolean(togglingIds[item.id]);

                return (
                  <div
                    key={item.id}
                    className="group grid grid-cols-1 items-center gap-4 px-5 py-4 transition-colors hover:bg-[#FAFBFD] md:grid-cols-12"
                  >
                    {/* Thumbnail + Title + Author */}
                    <div className="flex items-center gap-3.5 min-w-0 md:col-span-5">
                      <div className="relative h-[68px] w-[54px] shrink-0 overflow-hidden rounded-[8px] bg-[#F5F6F8] ring-1 ring-black/[0.06]">
                        <img
                          src={item.cover_thumb_url || item.cover_image_url}
                          alt={item.title}
                          className={`h-full w-full object-cover transition-opacity ${
                            isPublished ? "opacity-100" : "opacity-55 grayscale"
                          }`}
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-semibold tracking-[-0.01em] text-[#181B22]">
                          {item.title}
                        </p>
                        <p className="mt-0.5 truncate text-[12.5px] text-[#6B7280]">
                          {item.author_name}
                          {item.class_name ? ` · ${item.class_name}` : ""}
                          {item.student_id ? ` · ${item.student_id}` : ""}
                        </p>
                      </div>
                    </div>

                    {/* Category & Location */}
                    <div className="min-w-0 md:col-span-3">
                      <span className="inline-block max-w-full truncate rounded-full bg-[#F5F6F8] px-2.5 py-0.5 text-[11.5px] font-medium text-[#4B5563]">
                        {item.course_name || "Thiết kế Đồ họa"}
                      </span>
                      <p className="mt-1 truncate text-[12px] text-[#98A0AE]">
                        {item.exhibit_location_note || "Sảnh trưng bày A"}
                      </p>
                    </div>

                    {/* Votes */}
                    <div className="flex items-center gap-1.5 text-[13px] font-semibold tabular-nums text-[#23272F] md:col-span-1 md:justify-center">
                      <Heart className="h-3.5 w-3.5 fill-[#EF4444] text-[#EF4444]" />
                      <span>{item.vote_count}</span>
                    </div>

                    {/* 1-Click Publish / Hide Toggle */}
                    <div className="flex items-center md:col-span-2 md:justify-center">
                      <button
                        type="button"
                        disabled={isToggling}
                        onClick={() => handleToggleStatus(item)}
                        title={
                          isPublished
                            ? "Bấm để ẩn khỏi triển lãm"
                            : "Bấm để hiển thị lên triển lãm"
                        }
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium transition-all active:scale-95 disabled:opacity-60 ${
                          isPublished
                            ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20 hover:bg-emerald-100"
                            : "bg-[#F3F4F6] text-[#6B7280] ring-1 ring-black/[0.06] hover:bg-[#E5E7EB] hover:text-[#181B22]"
                        }`}
                      >
                        {isToggling ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : isPublished ? (
                          <Eye className="h-3.5 w-3.5" />
                        ) : (
                          <EyeOff className="h-3.5 w-3.5" />
                        )}
                        <span>{isPublished ? "Đang hiển thị" : "Đang ẩn"}</span>
                      </button>
                    </div>

                    {/* Edit & Delete Actions */}
                    <div className="flex items-center justify-end gap-1.5 md:col-span-1">
                      <button
                        type="button"
                        onClick={() => openEditDrawer(item)}
                        title="Chỉnh sửa tác phẩm"
                        aria-label={`Chỉnh sửa ${item.title}`}
                        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#F5F6F8] text-[#4B5563] transition-colors hover:bg-[#181B22] hover:text-white"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingTarget(item)}
                        title="Xóa tác phẩm"
                        aria-label={`Xóa ${item.title}`}
                        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#F5F6F8] text-[#6B7280] transition-colors hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>

      {/* ================================================================= */}
      {/* SLIDE-OVER DRAWER: CREATE / EDIT ARTWORK                          */}
      {/* ================================================================= */}
      {isDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={
            editingArtwork ? "Chỉnh sửa tác phẩm" : "Thêm tác phẩm mới"
          }
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !isSaving) {
              setIsDrawerOpen(false);
            }
          }}
          className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[2px]"
        >
          <div className="flex h-full w-full max-w-[520px] flex-col bg-white shadow-2xl">
            {/* Drawer Header */}
            <div className="flex items-center justify-between border-b border-[#F0F1F4] px-6 py-4">
              <div>
                <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-[#14161B]">
                  {editingArtwork ? "Chỉnh sửa tác phẩm" : "Thêm tác phẩm mới"}
                </h2>
                <p className="text-[12px] text-[#7E8594]">
                  Ảnh tải lên sẽ tự động tối ưu WebP và lưu trên Supabase
                  Storage.
                </p>
              </div>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setIsDrawerOpen(false)}
                aria-label="Đóng biểu mẫu"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#F5F6F8] text-[#5B6270] hover:bg-[#EAECEF] hover:text-[#181B22]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Form Body */}
            <form
              id="artwork-admin-form"
              onSubmit={handleSaveArtwork}
              className="flex-1 space-y-5 overflow-y-auto px-6 py-5"
            >
              {formError && (
                <div className="rounded-xl bg-[#FEF2F2] px-3.5 py-2.5 text-[12.5px] font-medium text-[#DC2626] ring-1 ring-[#EF4444]/20">
                  {formError}
                </div>
              )}

              {/* Drag & Drop Image Upload Zone */}
              <div>
                <label className="block text-[12.5px] font-semibold text-[#1F242D]">
                  Ảnh tác phẩm {!editingArtwork && <span className="text-[#EF4444]">*</span>}
                </label>

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingFile(true);
                  }}
                  onDragLeave={() => setIsDraggingFile(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`mt-2 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-5 transition-colors ${
                    isDraggingFile
                      ? "border-[#181B22] bg-[#F5F6F8]"
                      : "border-[#E2E6EE] bg-[#FAFBFD] hover:border-[#B4BAC6]"
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                    className="hidden"
                    onChange={(e) =>
                      handleSelectImageFile(e.target.files?.[0] ?? null)
                    }
                  />

                  {previewUrl ? (
                    <div className="flex w-full items-center gap-4">
                      <img
                        src={previewUrl}
                        alt="Xem trước tác phẩm"
                        className="h-28 w-22 shrink-0 rounded-xl object-cover shadow-sm ring-1 ring-black/[0.08]"
                      />
                      <div className="min-w-0 flex-1 text-left">
                        <p className="truncate text-[13px] font-semibold text-[#181B22]">
                          {selectedFile
                            ? selectedFile.name
                            : "Ảnh tác phẩm hiện tại"}
                        </p>
                        <p className="mt-0.5 text-[11.5px] text-[#7E8594]">
                          {selectedFile
                            ? `${(selectedFile.size / 1024 / 1024).toFixed(2)} MB · Sẵn sàng tải lên`
                            : "Bấm vào đây hoặc kéo ảnh mới vào để thay thế"}
                        </p>
                        <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-[11.5px] font-medium text-[#23272F] ring-1 ring-black/[0.08]">
                          <UploadCloud className="h-3.5 w-3.5" />
                          Chọn ảnh khác
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="py-3 text-center">
                      <UploadCloud className="mx-auto h-7 w-7 text-[#98A0AE]" />
                      <p className="mt-2 text-[13px] font-medium text-[#1F242D]">
                        Kéo thả ảnh vào đây hoặc bấm để chọn tệp
                      </p>
                      <p className="mt-0.5 text-[11.5px] text-[#98A0AE]">
                        JPG, PNG, WebP, AVIF · Tối đa 15MB
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Title */}
              <div>
                <label
                  htmlFor="art-title"
                  className="block text-[12.5px] font-semibold text-[#1F242D]"
                >
                  Tên tác phẩm <span className="text-[#EF4444]">*</span>
                </label>
                <input
                  id="art-title"
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, title: e.target.value }))
                  }
                  placeholder="Ví dụ: Form & Noise — In Risograph"
                  className="mt-1.5 h-10 w-full rounded-xl bg-[#FAFBFD] px-3.5 text-[13px] text-[#181B22] ring-1 ring-black/[0.08] transition focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#181B22]"
                />
              </div>

              {/* Student Name + Class */}
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="art-author"
                    className="block text-[12.5px] font-semibold text-[#1F242D]"
                  >
                    Tên sinh viên <span className="text-[#EF4444]">*</span>
                  </label>
                  <input
                    id="art-author"
                    type="text"
                    required
                    value={form.author_name}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        author_name: e.target.value,
                      }))
                    }
                    placeholder="Nguyễn Minh Khôi"
                    className="mt-1.5 h-10 w-full rounded-xl bg-[#FAFBFD] px-3.5 text-[13px] text-[#181B22] ring-1 ring-black/[0.08] transition focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#181B22]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="art-class"
                    className="block text-[12.5px] font-semibold text-[#1F242D]"
                  >
                    Lớp
                  </label>
                  <input
                    id="art-class"
                    type="text"
                    value={form.class_name}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        class_name: e.target.value,
                      }))
                    }
                    placeholder="ĐH22-A1"
                    className="mt-1.5 h-10 w-full rounded-xl bg-[#FAFBFD] px-3.5 text-[13px] text-[#181B22] ring-1 ring-black/[0.08] transition focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#181B22]"
                  />
                </div>
              </div>

              {/* Category + Location */}
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="art-category"
                    className="block text-[12.5px] font-semibold text-[#1F242D]"
                  >
                    Hạng mục
                  </label>
                  <select
                    id="art-category"
                    value={form.course_name}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        course_name: e.target.value,
                      }))
                    }
                    className="mt-1.5 h-10 w-full rounded-xl bg-[#FAFBFD] px-3 text-[13px] text-[#181B22] ring-1 ring-black/[0.08] transition focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#181B22]"
                  >
                    {categoryOptions.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="art-location"
                    className="block text-[12.5px] font-semibold text-[#1F242D]"
                  >
                    Khu vực trưng bày
                  </label>
                  <select
                    id="art-location"
                    value={form.exhibit_location_note}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        exhibit_location_note: e.target.value,
                      }))
                    }
                    className="mt-1.5 h-10 w-full rounded-xl bg-[#FAFBFD] px-3 text-[13px] text-[#181B22] ring-1 ring-black/[0.08] transition focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#181B22]"
                  >
                    {DEFAULT_LOCATIONS.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Description */}
              <div>
                <label
                  htmlFor="art-desc"
                  className="block text-[12.5px] font-semibold text-[#1F242D]"
                >
                  Mô tả ý tưởng
                </label>
                <textarea
                  id="art-desc"
                  rows={3}
                  value={form.concept_description}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      concept_description: e.target.value,
                    }))
                  }
                  placeholder="Mô tả ngắn gọn ý tưởng, chất liệu in hoặc thông điệp đồ án..."
                  className="mt-1.5 w-full resize-none rounded-xl bg-[#FAFBFD] p-3 text-[13px] leading-relaxed text-[#181B22] ring-1 ring-black/[0.08] transition focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#181B22]"
                />
              </div>

              {/* Publish Status Toggle */}
              <div>
                <span className="block text-[12.5px] font-semibold text-[#1F242D]">
                  Trạng thái hiển thị
                </span>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({ ...prev, status: "PUBLISHED" }))
                    }
                    className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl py-2.5 text-[12.5px] font-semibold transition ${
                      form.status === "PUBLISHED"
                        ? "bg-[#181B22] text-white"
                        : "bg-[#F5F6F8] text-[#5B6270] hover:bg-[#EAECEF]"
                    }`}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Hiển thị ngay</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({ ...prev, status: "DRAFT" }))
                    }
                    className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl py-2.5 text-[12.5px] font-semibold transition ${
                      form.status !== "PUBLISHED"
                        ? "bg-[#181B22] text-white"
                        : "bg-[#F5F6F8] text-[#5B6270] hover:bg-[#EAECEF]"
                    }`}
                  >
                    <EyeOff className="h-3.5 w-3.5" />
                    <span>Lưu nháp / Ẩn</span>
                  </button>
                </div>
              </div>
            </form>

            {/* Drawer Footer */}
            <div className="flex items-center justify-end gap-2.5 border-t border-[#F0F1F4] px-6 py-4">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setIsDrawerOpen(false)}
                className="h-10 cursor-pointer rounded-full bg-[#F5F6F8] px-4 text-[12.5px] font-medium text-[#23272F] transition hover:bg-[#EAECEF]"
              >
                Hủy
              </button>
              <button
                type="submit"
                form="artwork-admin-form"
                disabled={isSaving}
                className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-[#181B22] px-5 text-[12.5px] font-semibold text-white transition hover:bg-[#2B303C] disabled:opacity-60"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Đang lưu...</span>
                  </>
                ) : (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>
                      {editingArtwork ? "Lưu thay đổi" : "Đăng tác phẩm"}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* DELETE CONFIRMATION MODAL                                         */}
      {/* ================================================================= */}
      {deletingTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Xác nhận xóa tác phẩm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !isDeleting) {
              setDeletingTarget(null);
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-[400px] rounded-[20px] bg-white p-6 shadow-2xl">
            <h3 className="text-[16px] font-semibold text-[#14161B]">
              Xóa tác phẩm này?
            </h3>
            <p className="mt-2 text-[13px] leading-relaxed text-[#6B7280]">
              Tác phẩm{" "}
              <strong className="font-semibold text-[#181B22]">
                {deletingTarget.title}
              </strong>{" "}
              (của {deletingTarget.author_name}) sẽ bị xóa vĩnh viễn khỏi
              Supabase và không thể hoàn tác.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeletingTarget(null)}
                className="h-9 cursor-pointer rounded-full bg-[#F5F6F8] px-4 text-[12.5px] font-medium text-[#23272F] hover:bg-[#EAECEF]"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[#EF4444] px-4 text-[12.5px] font-semibold text-white hover:bg-[#DC2626] disabled:opacity-60"
              >
                {isDeleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{isDeleting ? "Đang xóa..." : "Xóa vĩnh viễn"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* FLOATING TOAST FEEDBACK                                           */}
      {/* ================================================================= */}
      {toast && (
        <div className="pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2">
          <div
            className={`rounded-full px-4 py-2 text-[12.5px] font-medium text-white shadow-xl ${
              toast.tone === "error" ? "bg-[#DC2626]" : "bg-[#181B22]"
            }`}
          >
            {toast.message}
          </div>
        </div>
      )}
    </div>
  );
}
