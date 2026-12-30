"use client";

import type { Department } from "@/lib/departments";
import { useMemo, useState, useRef, useEffect } from "react";
import { GraduationCap, Loader2, Search, ShieldCheck, User } from "lucide-react";
import type { Profile, UserRole } from "@/types/database";

interface AdminUsersPanelProps {
  departments: Department[];
  users: Profile[];
  onUsersChange: (next: Profile[]) => void;
  onNotify: (msg: string, tone?: "ok" | "error") => void;
}

export function AdminUsersPanel({
  users, departments,
  onUsersChange,
  onNotify,
}: AdminUsersPanelProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [target,setTarget] = useState<Profile | null>(null);
  useEffect(()=>{
    if (target) dialog.current?.showModal();
  },[target]);
  const [ids,setIds] = useState<string[]>([]);
  const [failure,setFailure] = useState("");
  const available = departments.filter(d=>d.active);
  const [query, setQuery] = useState("");
  const [updatingIds, setUpdatingIds] = useState<Record<string, boolean>>({});

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.email.toLowerCase().includes(q) ||
        (u.full_name ?? "").toLowerCase().includes(q)
    );
  }, [users, query]);

  async function handleRoleChange(user: Profile, nextRole: "VOTER" | "TEACHER") {
    setFailure("");
    setUpdatingIds((prev) => ({ ...prev, [user.id]: true }));
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id, role: nextRole, departmentIds: nextRole==="TEACHER" ? ids : [] }),
      });
      const json = (await res.json()) as { user?: Profile; error?: string };
      if (!res.ok || !json.user) {
        throw new Error(json.error || "Cập nhật quyền thất bại.");
      }
      dialog.current?.close();
      onUsersChange(
        users.map((item) => (item.id === user.id ? json.user! : item))
      );
      onNotify(
        nextRole === "TEACHER"
          ? `Đã cập nhật phân công cho ${user.email}`
          : `Đã gỡ quyền Giáo viên của ${user.email}`
      );
    } catch (err) {
      setFailure(err instanceof Error ? err.message : "Không thể cập nhật quyền.");
    } finally {
      setUpdatingIds((prev) => {
        const next = { ...prev };
        delete next[user.id];
        return next;
      });
    }
  }

  function renderRoleBadge(role: UserRole) {
    if (role === "ADMIN") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-[#0d0c22] px-2.5 py-0.5 text-[11.5px] font-semibold text-white">
          <ShieldCheck className="h-3 w-3 text-[#ea4c89]" />
          Quản trị viên
        </span>
      );
    }
    if (role === "TEACHER") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-[#fdedf3] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#ea4c89]">
          <GraduationCap className="h-3 w-3" />
          Giáo viên
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#f3f3f6] px-2.5 py-0.5 text-[11.5px] font-medium text-[#6e6d7a]">
        <User className="h-3 w-3" />
        Người dùng / SV
      </span>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="mt-0.5 text-[13px] text-[#6e6d7a]">
            Giáo viên chỉ xem và xét duyệt bài trong các khoa được phân công.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#98959f]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm theo email hoặc họ tên..."
            className="h-10 w-full rounded-full border border-[#e7e7e9] bg-[#faf9fb] pr-4 pl-10 text-[13px] text-[#0d0c22] outline-none focus:border-[#0d0c22] focus:bg-white"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-[18px] border border-[#e7e7e9] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left max-md:block">
            <thead className="max-md:sr-only">
              <tr className="border-b border-[#e7e7e9] bg-[#faf9fb] text-[11.5px] font-semibold text-[#6e6d7a]">
                <th className="px-5 py-3">Tài khoản</th>
                <th className="px-5 py-3">Vai trò hiện tại</th>
                <th className="px-5 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f3f3f6] text-[13.5px] max-md:block">
              {filtered.map((user) => {
                const isBusy = Boolean(updatingIds[user.id]);
                const isAdmin = user.role === "ADMIN";
                const isTeacher = user.role === "TEACHER";

                return (
                  <tr key={user.id} className="hover:bg-[#faf9fb]/60 max-md:flex max-md:flex-wrap max-md:items-center max-md:gap-2 max-md:p-3">
                    <td className="min-w-0 max-md:basis-full md:px-5 md:py-3.5">
                      <div className="flex items-center gap-3">
                        {user.avatar_url ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={user.avatar_url}
                            alt={user.full_name || user.email}
                            className="h-9 w-9 rounded-full object-cover ring-1 ring-black/[0.06]"
                          />
                        ) : (
                          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#f3f3f6] text-[12px] font-bold text-[#0d0c22]">
                            {(user.full_name || user.email)
                              .slice(0, 2)
                              .toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-[#0d0c22]">
                            {user.full_name || "Chưa cập nhật tên"}
                          </div>
                          <div className="truncate text-[12px] text-[#6e6d7a]">
                            {user.email}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="md:px-5 md:py-3.5">{renderRoleBadge(user.role)}
                      {isTeacher && <p className="mt-1 max-w-64 wrap-anywhere text-xs text-[var(--subtle)]">
                        {departments.filter(d=>user.teacher_department_ids?.includes(d.id)).map(d=>d.name).join(" · ") || "Chưa phân công"}
                      </p>}
                    </td>

                    <td className="ml-auto text-right md:px-5 md:py-3.5">
                      {isAdmin ? (
                        <span className="text-[12px] text-[#98959f]">
                          Quản trị hệ thống
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setTarget(user);
                            setIds(available.filter(d=>user.teacher_department_ids?.includes(d.id)).map(d=>d.id));
                            setFailure("");
                          }}
                          className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[12px] font-semibold transition-colors disabled:opacity-50 ${
                            isTeacher
                              ? "border border-[#e7e7e9] bg-white text-[#524b63] hover:bg-rose-50 hover:text-rose-600"
                              : "bg-[#0d0c22] text-white hover:bg-[#3a3546]"
                          }`}
                        >
                          {isBusy && (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          )}
                          <span>
                            {isTeacher ? "Sửa phân công" : "Cấp quyền Giáo viên"}
                          </span>
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}

              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={3}
                    className="px-5 py-10 text-center text-[13px] text-[#6e6d7a]"
                  >
                    Không tìm thấy tài khoản phù hợp. Người dùng cần đăng nhập
                    Google ít nhất 1 lần để xuất hiện tại đây.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      <dialog ref={dialog} onClose={()=>setTarget(null)} aria-labelledby="assignment-title"
        onCancel={e=>{if(target && updatingIds[target.id]) e.preventDefault()}}
        className="m-auto max-h-[90dvh] w-[min(92vw,440px)] overflow-y-auto rounded-2xl border border-[var(--edge)] bg-[var(--surface)] p-5 text-[var(--title)] shadow-xl backdrop:bg-black/45">
        {target && <fieldset disabled={!!updatingIds[target.id]} className="min-w-0 space-y-4 text-sm">
          <h2 id="assignment-title" className="text-lg font-semibold">Phân công giáo viên</h2>
          <p className="break-all text-[var(--subtle)]">{[target.full_name,target.email].filter(Boolean).join(" · ")}</p>
          <fieldset className="space-y-2">
            <legend className="mb-1 font-medium">Khoa phụ trách</legend>
            {available.map(d=><label key={d.id} className="flex cursor-pointer items-center gap-3 rounded-xl border border-[var(--edge)] p-3 has-checked:border-[#ea4c89] has-checked:bg-[#ea4c89]/10">
              <input type="checkbox" className="size-4 shrink-0 accent-[#ea4c89]" checked={ids.includes(d.id)}
                onChange={e=>setIds(e.target.checked ? [...ids,d.id] : ids.filter(id=>id!==d.id))}/>
              <span className="min-w-0 wrap-anywhere">{d.name}</span>
            </label>)}
            {!available.length && <p>Hãy bật ít nhất một khoa để phân công</p>}
          </fieldset>
          {failure && <p role="alert" className="text-[var(--accent)]">{failure}</p>}
          <div className="flex flex-wrap items-center justify-end gap-2">
            {target.role==="TEACHER" && <button type="button" className="mr-auto py-2 text-[var(--accent)]" onClick={()=>{
              if (window.confirm("Gỡ quyền giáo viên và tất cả khoa phụ trách của "+target.email+"?")) void handleRoleChange(target,"VOTER");
            }}>Gỡ quyền</button>}
            <button className="rounded-full border border-[#e7e7e9] px-4 py-2" onClick={()=>dialog.current?.close()}>Hủy</button>
            <button disabled={!ids.length} className="rounded-full bg-[#0d0c22] px-4 py-2 text-white disabled:opacity-50" onClick={()=>handleRoleChange(target,"TEACHER")}>{updatingIds[target.id]?"Đang lưu…":"Lưu"}</button>
          </div>
        </fieldset>}
      </dialog>
    </div>
  );
}
