import { Link, NavLink } from "react-router-dom";

import { useAuth } from "../../auth/AuthContext";
import { useMenuItems } from "../../hooks/useMenuItems";
import { useUnreadNotifications } from "../../hooks/useUnreadNotifications";
import { LogoutIcon, LogoIcon } from "../icons";
import styles from "./Sidebar.module.css";

// Базовый адрес админ-панели (отдельное приложение).
// В проде задаётся через VITE_ADMIN_URL, иначе dev-порт 3001.
const ADMIN_BASE = (import.meta.env.VITE_ADMIN_URL as string | undefined) ?? "http://localhost:3001";

export function Sidebar() {
  const { user, logout } = useAuth();
  const menuItems = useMenuItems();
  const unread = useUnreadNotifications();

  const renderLabel = (item: (typeof menuItems)[number]) => (
    <>
      <span>{item.label}</span>
      {item.id === "notifications" && unread > 0 && (
        <span key={unread} className={styles.badge}>
          {unread > 99 ? "99+" : unread}
        </span>
      )}
    </>
  );

  return (
    <aside className={styles.sidebar}>
      <Link to="/" className={styles.brand}>
        <LogoIcon />
        <span>MusicRelese</span>
      </Link>

      {user && <p className={styles.userName}>{user.artist_name ?? user.email}</p>}

      <nav className={styles.nav}>
        {menuItems.map((item) =>
          item.external ? (
            <a
              key={item.id}
              href={`${ADMIN_BASE}${item.path}`}
              className={styles.link}
              target="_blank"
              rel="noreferrer"
            >
              <span className={styles.emoji}>{item.icon}</span>
              {renderLabel(item)}
            </a>
          ) : (
            <NavLink
              key={item.id}
              to={item.path}
              className={({ isActive }) =>
                [styles.link, isActive ? styles.active : ""].filter(Boolean).join(" ")
              }
            >
              <span className={styles.emoji}>{item.icon}</span>
              {renderLabel(item)}
            </NavLink>
          ),
        )}
      </nav>

      <button
        type="button"
        className={[styles.link, styles.action, styles.logout].filter(Boolean).join(" ")}
        onClick={logout}
      >
        <LogoutIcon size={18} />
        <span>Выйти</span>
      </button>
    </aside>
  );
}
