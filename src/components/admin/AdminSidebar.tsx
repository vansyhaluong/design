"use client";

import Image from "next/image";
import Link from "next/link";
import { FileDown } from "lucide-react";
import { ChartNoAxesCombined, CalendarDays, GalleryHorizontalEnd, Images, LayoutDashboard, MapPin, Shapes, Trophy, Users } from "lucide-react";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup,
  SidebarHeader, SidebarMenu, SidebarMenuItem, useSidebar,
} from "@/components/ui/sidebar";
import type { AuthUser } from "@/types/database";
import styles from "./AdminWorkspace.module.css";

export const sections = {
  OVERVIEW: { label: "Tổng quan", icon: LayoutDashboard },
  COMPARISON: { label: "So sánh triển lãm", icon: ChartNoAxesCombined },
  REPORTS: { label: "Báo cáo", icon: FileDown },
  ARTWORKS: { label: "Tác phẩm", icon: Images },
  THEMES: { label: "Chủ đề", icon: Shapes },
  EVENTS: { label: "Sự kiện", icon: CalendarDays },
  LOCATIONS: { label: "Nơi trưng bày", icon: MapPin },
  USERS: { label: "Phân quyền", icon: Users },
};
export type AdminTab = keyof typeof sections;

type Props = {
  user: AuthUser;
  selected: AdminTab;
  onSelect: (tab: AdminTab) => void;
  counts: Partial<Record<AdminTab, number>>;
};

export function AdminSidebar({ user, selected, onSelect, counts }: Props) {
  const { setOpenMobile } = useSidebar();
  const admin = user.role === "ADMIN";
  const tabs = (Object.keys(sections) as AdminTab[]).filter(key => admin || key === "ARTWORKS");
  const name = user.full_name?.trim() || user.email;

  return (
    <Sidebar className={styles.sidebar}>
      <SidebarHeader className="p-0">
        <Link href="/" className={styles.brand} aria-label="Về trang triển lãm">
          <Image src="/images/logo-fit-tdc.png" alt="" width={32} height={32} className="shrink-0" />
          <span className={styles.label}>Triển lãm TDC<small>Khoa Công nghệ Thông tin</small></span>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <nav aria-label="Quản lý">
          <SidebarGroup>
            <h2 className={styles.caption}>{admin ? "Quản lý" : "Duyệt bài"}</h2>
            <SidebarMenu>
              {tabs.map(key => {
                const { label, icon: Icon } = sections[key];
                const count = counts[key];
                const pending = key === "ARTWORKS" && !!count;
                const title = pending ? `${label} · ${count} chờ duyệt` : label;
                return (
                  <SidebarMenuItem key={key}>
                    <button type="button" className={styles.item} title={title} aria-label={title}
                      aria-pressed={selected === key}
                      onClick={() => {
                        onSelect(key);
                        setOpenMobile(false);
                        window.scrollTo({ top: 0, behavior: "instant" });
                      }}>
                      <Icon size={16} />
                      <span className={styles.label}>{label}</span>
                      {count !== undefined && <span className={styles.count} data-pending={pending}>{count}</span>}
                    </button>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroup>
        </nav>
        <SidebarGroup>
          <h2 className={styles.caption}>Truy cập nhanh</h2>
          <Link href="/" title="Trang triển lãm" aria-label="Trang triển lãm" className={styles.item}>
            <GalleryHorizontalEnd size={16} /><span className={styles.label}>Trang triển lãm</span>
          </Link>
          <Link href="/ranking" title="Bảng xếp hạng" aria-label="Bảng xếp hạng" className={styles.item}>
            <Trophy size={16} /><span className={styles.label}>Bảng xếp hạng</span>
          </Link>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="p-0">
        <div className={styles.account} title={user.email}>
          <span className={styles.avatar}>{name.charAt(0).toUpperCase()}</span>
          <span className={styles.label}>{name}<small>{admin ? "Quản trị viên" : "Giáo viên"}</small></span>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
