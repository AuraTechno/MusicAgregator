import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeftRight,
  Briefcase,
  ChevronDown,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Megaphone,
  Music2,
  Settings,
  Users,
  Wallet,
} from "lucide-react";
import { Suspense, useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";

import { PERMISSION, type AdminUser } from "../../api/admin";
import { useAuth } from "../../auth/AuthContext";
import { pageAnimate, pageExit, pageInitial, pageTransition } from "../../lib/motion";
import { PageFallback } from "../PageFallback";
import { ToggleTheme } from "../ToggleTheme";
import styles from "./AdminLayout.module.css";

const roleLabels: Record<string, string> = {
  superadmin: "Суперадминистратор",
  moderator: "Модератор",
};

interface NavItem {
  to: string;
  icon: typeof LayoutDashboard;
  label: string;
  permission?: string;
}

const NAV_ITEMS: NavItem[] = [
  { to: "/admin/dashboard", icon: LayoutDashboard, label: "Дашборд" },
  {
    to: "/admin/moderation",
    icon: Music2,
    label: "Модерация",
    permission: PERMISSION.MODERATE_RELEASES,
  },
  {
    to: "/admin/finance/users",
    icon: Wallet,
    label: "Финансы",
    permission: PERMISSION.MANAGE_FINANCE,
  },
  {
    to: "/admin/finance/transactions",
    icon: ArrowLeftRight,
    label: "История транзакций",
    permission: PERMISSION.MANAGE_FINANCE,
  },
  {
    to: "/admin/support",
    icon: LifeBuoy,
    label: "Поддержка",
    permission: PERMISSION.HANDLE_SUPPORT,
  },
  {
    to: "/admin/users",
    icon: Users,
    label: "Пользователи",
    permission: PERMISSION.MANAGE_USERS,
  },
  {
    to: "/admin/staff",
    icon: Briefcase,
    label: "Персонал",
    permission: PERMISSION.MANAGE_STAFF,
  },
  {
    to: "/admin/settings",
    icon: Settings,
    label: "Глобальные настройки",
    permission: PERMISSION.MANAGE_GLOBAL_SETTINGS,
  },
  {
    to: "/admin/notifications/broadcast",
    icon: Megaphone,
    label: "Рассылка",
    permission: PERMISSION.MANAGE_NOTIFICATIONS,
  },
];

function visibleNavItems(user: AdminUser | null): NavItem[] {
  if (!user) return [];
  const codes = new Set(user.permissions.map((p) => p.code));
  return NAV_ITEMS.filter((item) => !item.permission || codes.has(item.permission));
}

function initialsOf(name: string | null | undefined): string {
  const value = (name ?? "A").trim();
  const parts = value.split(/\s+/).filter(Boolean);
  return `${parts[0]?.[0] ?? "A"}${parts[1]?.[0] ?? ""}`.toUpperCase();
}

export function AdminLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const items = visibleNavItems(user);

  useEffect(() => {
    if (!menuOpen) return;
    function onPointerDown(event: MouseEvent) {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [menuOpen]);

  return (
    <div className={styles.layout}>
      <aside className={styles.sidebar}>
        <div className={styles.brand}>
          <span className={styles.brandBadge}>MR</span>
          <span className={styles.brandName}>Админ-панель</span>
        </div>
        <nav className={styles.nav}>
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                isActive ? `${styles.navLink} ${styles.active}` : styles.navLink
              }
            >
              <item.icon size={18} strokeWidth={2} />
              <span className={styles.navLabel}>{item.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className={styles.sidebarFooter}>
          <div className={styles.user}>
            <div className={styles.userName}>{user?.full_name ?? user?.email}</div>
            <div className={styles.userRole}>
              {user ? (roleLabels[user.role_name ?? ""] ?? user.role_name) : ""}
            </div>
          </div>
          <button type="button" className={styles.logout} onClick={logout}>
            <LogOut size={15} />
            Выйти
          </button>
        </div>
      </aside>

      <div className={styles.main}>
        <header className={styles.header}>
          <div className={styles.left}>
            <span className={styles.headerTitle}>MusicRelese Admin</span>
          </div>

          <div className={styles.right} ref={menuRef}>
            <ToggleTheme />
            <button
              type="button"
              className={styles.avatarBtn}
              onClick={() => setMenuOpen((value) => !value)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
            >
              <span className={styles.avatar}>{initialsOf(user?.full_name ?? user?.email)}</span>
              <span className={styles.avatarName}>
                {user?.full_name ?? user?.email ?? "Админ"}
              </span>
              <ChevronDown size={16} className={menuOpen ? styles.chevronOpen : ""} />
            </button>
            {menuOpen && (
              <div className={styles.dropdown} role="menu">
                <div className={styles.dropdownUser}>
                  <div className={styles.dropdownName}>{user?.full_name}</div>
                  <div className={styles.dropdownEmail}>{user?.email}</div>
                </div>
                <button
                  type="button"
                  className={styles.dropdownItem}
                  onClick={logout}
                  role="menuitem"
                >
                  <LogOut size={16} />
                  Выйти
                </button>
              </div>
            )}
          </div>
        </header>

        <main className={styles.content}>
          <Suspense fallback={<PageFallback />}>
            {/* wait: старый контент уходит за 0.05s (мгновенно) и полностью размонтируется
                до монтирования нового — страницы никогда не накладываются друг на друга */}
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={location.pathname}
                className="page-transition"
                initial={pageInitial}
                animate={pageAnimate}
                exit={pageExit}
                transition={pageTransition}
              >
                <Outlet />
              </motion.div>
            </AnimatePresence>
          </Suspense>
        </main>
      </div>
    </div>
  );
}