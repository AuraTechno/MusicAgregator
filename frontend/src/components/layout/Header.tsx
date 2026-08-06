import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ChevronDown, LogOut, Wallet2 } from "lucide-react";

import { useAuth } from "../../auth/AuthContext";
import { getWallet } from "../../api/wallet";
import { LogoIcon } from "../icons";
import { ToggleTheme } from "../ToggleTheme";
import { ButtonLink } from "../ui/Button";
import styles from "./Header.module.css";

function initialsOf(name: string | null | undefined): string {
  const value = (name ?? "Г").trim();
  const parts = value.split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "Г";
  const second = parts[1]?.[0] ?? "";
  return `${first}${second}`.toUpperCase();
}

function formatRubles(value: number): string {
  return `${value.toLocaleString("ru-RU")} ₽`;
}

export function Header() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [balance, setBalance] = useState<number | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) {
      setBalance(null);
      return;
    }
    let cancelled = false;
    getWallet()
      .then((wallet) => {
        if (!cancelled) setBalance(Number(wallet.balance));
      })
      .catch(() => {
        /* баланс не критичен */
      });
    return () => {
      cancelled = true;
    };
  }, [user, location.pathname]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent) {
      if (!menuRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  return (
    <header className={styles.header}>
      <div className={styles.left}>
        <Link to="/" className={styles.logo}>
          <LogoIcon />
          <span>MusicRelese</span>
        </Link>
      </div>

      <div className={styles.right} ref={menuRef}>
        <ToggleTheme />
        {user ? (
          <>
            <Link to="/app/wallet" className={styles.wallet} title="Кошелёк">
              <Wallet2 size={16} />
              <span className={styles.walletBalance}>
                {balance === null ? "—" : formatRubles(balance)}
              </span>
            </Link>
            <button
              type="button"
              className={styles.avatarBtn}
              onClick={() => setOpen((value) => !value)}
              aria-haspopup="menu"
              aria-expanded={open}
            >
              <span className={styles.avatar}>{initialsOf(user.artist_name ?? user.email)}</span>
              <span className={styles.avatarName}>{user.artist_name ?? "Кабинет"}</span>
              <ChevronDown
                size={16}
                className={open ? styles.chevronOpen : ""}
              />
            </button>
            {open && (
              <div className={styles.dropdown} role="menu">
                <div className={styles.dropdownUser}>
                  <div className={styles.dropdownName}>{user.artist_name}</div>
                  <div className={styles.dropdownEmail}>{user.email}</div>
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
          </>
        ) : (
          <nav className={styles.actions}>
            <ButtonLink to="/auth" variant="ghost">
              Войти
            </ButtonLink>
            <ButtonLink to="/auth?tab=register" variant="primary">
              Регистрация
            </ButtonLink>
          </nav>
        )}
      </div>
    </header>
  );
}