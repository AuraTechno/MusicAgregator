import { useMemo } from "react";

import { useAuth } from "../auth/AuthContext";

export interface MenuItem {
  id: string;
  label: string;
  icon: string;
  path: string;
  /** Внешняя ссылка (админ-панель) */
  external?: boolean;
  /** Код(ы) разрешений: пункт виден при наличии любого из них */
  permissions?: string[];
}

// Базовые пункты — для всех авторизованных
const baseItems: MenuItem[] = [
  { id: "dashboard", label: "Дашборд", icon: "📊", path: "/app/dashboard" },
];

// Пункты артиста
const artistItems: MenuItem[] = [
  { id: "releases", label: "Мои релизы", icon: "🎵", path: "/app/releases" },
  { id: "create-release", label: "Создать релиз", icon: "➕", path: "/app/release/create" },
  { id: "wallet", label: "Кошелёк", icon: "💰", path: "/app/wallet" },
  { id: "notifications", label: "Уведомления", icon: "🔔", path: "/app/notifications" },
  { id: "support", label: "Поддержка", icon: "🎫", path: "/app/support" },
];

// Пункты сотрудника (админ-панель), с фильтром по разрешениям
const staffItems: MenuItem[] = [
  {
    id: "moderation",
    label: "Модерация",
    icon: "🎵",
    path: "/admin/releases",
    external: true,
    permissions: ["moderate_releases"],
  },
  {
    id: "finance",
    label: "Финансы",
    icon: "💰",
    path: "/admin/finance",
    external: true,
    permissions: ["manage_finance"],
  },
  {
    id: "support-admin",
    label: "Поддержка",
    icon: "🎫",
    path: "/admin/support",
    external: true,
    permissions: ["handle_support"],
  },
  {
    id: "staff",
    label: "Персонал",
    icon: "👥",
    path: "/admin/staff",
    external: true,
    permissions: ["manage_staff"],
  },
  {
    id: "users",
    label: "Пользователи",
    icon: "👤",
    path: "/admin/users",
    external: true,
    permissions: ["manage_users", "view_all_users"],
  },
  {
    id: "settings",
    label: "Глобальные настройки",
    icon: "⚙️",
    path: "/admin/settings",
    external: true,
    permissions: ["manage_global_settings"],
  },
];

const profileItem: MenuItem = { id: "profile", label: "Профиль", icon: "👤", path: "/app/profile" };

const STAFF_PERMISSIONS = [
  "moderate_releases",
  "manage_finance",
  "handle_support",
  "manage_staff",
  "manage_users",
  "view_all_users",
  "manage_global_settings",
];

function hasAnyPermission(permissions: string[], needed?: string[]): boolean {
  if (!needed || needed.length === 0) return true;
  return needed.some((code) => permissions.includes(code));
}

/** Динамическое меню боковой панели: артист / сотрудник / суперадмин. */
export function useMenuItems(): MenuItem[] {
  const { user } = useAuth();

  return useMemo(() => {
    const permissions = user?.permissions ?? [];

    // Обычный пользователь (артист): role_id = NULL
    if (!user?.role_id) {
      return [...baseItems, ...artistItems, profileItem];
    }

    // Сотрудник: пункты админ-панели по разрешениям
    const filteredStaff = staffItems.filter((item) =>
      hasAnyPermission(permissions, item.permissions),
    );

    // Суперадмин видит всё: пункты сотрудников + все остальные (пункты артиста)
    const isSuperadmin =
      user.role_name === "superadmin" ||
      STAFF_PERMISSIONS.every((code) => permissions.includes(code));

    if (isSuperadmin) {
      return [...baseItems, ...filteredStaff, ...artistItems, profileItem];
    }

    return [...baseItems, ...filteredStaff, profileItem];
  }, [user]);
}
