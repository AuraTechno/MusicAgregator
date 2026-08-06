import { motion } from "framer-motion";
import { ArrowUpDown, ChevronRight, Search } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  getFinanceUsers,
  type AdminFinanceUser,
  type AdminFinanceUserPage,
} from "../api/admin";
import { ApiError } from "../api/client";
import { fadeItem, staggerContainer } from "../lib/motion";
import { Skeleton } from "../components/Skeleton";
import styles from "./FinanceUsersPage.module.css";

type SortKey = "created_at" | "name" | "balance";

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "created_at", label: "Сначала новые" },
  { value: "name", label: "По алфавиту" },
  { value: "balance", label: "По балансу" },
];

function formatRubles(value: number): string {
  return new Intl.NumberFormat("ru-RU", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function fullName(user: AdminFinanceUser): string {
  return [user.last_name, user.first_name, user.middle_name]
    .filter(Boolean)
    .join(" ")
    .trim();
}

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString("ru-RU");
}

export function FinanceUsersPage() {
  const navigate = useNavigate();
  const [users, setUsers] = useState<AdminFinanceUser[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortKey>("created_at");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const searchTimer = useRef<number>();

  const pageSize = 20;

  const load = useCallback(async () => {
    window.clearTimeout(searchTimer.current);
    searchTimer.current = window.setTimeout(async () => {
      try {
        setLoading(true);
        setError(null);
        const data: AdminFinanceUserPage = await getFinanceUsers({
          q: search,
          sort,
          page,
          page_size: pageSize,
        });
        setUsers(data.items);
        setTotal(data.total);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Не удалось загрузить пользователей");
      } finally {
        setLoading(false);
      }
    }, search ? 300 : 0);
  }, [search, sort, page]);

  useEffect(() => {
    void load();
    return () => window.clearTimeout(searchTimer.current);
  }, [load]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div>
      <motion.div variants={staggerContainer} initial="hidden" animate="show">
        <motion.div variants={fadeItem}>
          <h1 className={styles.title}>Финансы · Пользователи</h1>
          <p className={styles.subtitle}>
            Балансы кошельков пользователей платформы.
          </p>
        </motion.div>
      </motion.div>

      {error && <div className={styles.error}>{error}</div>}

      <div className={styles.toolbar}>
        <div className={styles.searchWrap}>
          <Search size={16} className={styles.searchIcon} />
          <input
            className={styles.searchInput}
            type="text"
            placeholder="Поиск по имени, email…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <div className={styles.sortWrap}>
          <ArrowUpDown size={14} className={styles.sortIcon} />
          <select
            className={styles.sortSelect}
            value={sort}
            onChange={(e) => {
              setSort(e.target.value as SortKey);
              setPage(1);
            }}
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th className={styles.idCol}>ID</th>
              <th>ФИО</th>
              <th>Email</th>
              <th className={styles.numCol}>Баланс</th>
              <th>Дата регистрации</th>
              <th>Действия</th>
            </tr>
          </thead>
          <motion.tbody variants={staggerContainer} initial="hidden" animate="show">
            {loading && (
              <tr>
                <td colSpan={6}>
                  <Skeleton height={220} radius={8} />
                </td>
              </tr>
            )}
            {!loading && users.length === 0 && (
              <tr>
                <td colSpan={6} className={styles.empty}>
                  Пользователи не найдены
                </td>
              </tr>
            )}
            {!loading &&
              users.map((user, i) => (
                <motion.tr
                  key={user.id}
                  variants={fadeItem}
                  className={[styles.row, i % 2 === 1 ? styles.rowAlt : ""].join(" ")}
                  onClick={() => navigate(`/admin/finance/users/${user.id}`)}
                >
                  <td className={`${styles.idCol} ${styles.mono}`} title={user.id}>
                    {user.id.slice(0, 8)}
                  </td>
                  <td className={styles.cellName}>{fullName(user) || "—"}</td>
                  <td className={styles.cellEmail}>{user.email}</td>
                  <td className={styles.numCol}>
                    <span
                      className={
                        user.balance > 0 ? styles.amountPos : styles.amountZero
                      }
                    >
                      {formatRubles(user.balance)} ₽
                    </span>
                  </td>
                  <td>{formatDate(user.created_at)}</td>
                  <td className={styles.actionsCol}>
                    <ChevronRight size={16} className={styles.rowArrow} />
                  </td>
                </motion.tr>
              ))}
          </motion.tbody>
        </table>
      </div>

      <div className={styles.pagination}>
        <button
          className={styles.pageBtn}
          disabled={page <= 1}
          onClick={() => setPage(page - 1)}
        >
          ← Назад
        </button>
        <span className={styles.pageInfo}>
          Страница {page} из {totalPages} · всего {total}
        </span>
        <button
          className={styles.pageBtn}
          disabled={page >= totalPages}
          onClick={() => setPage(page + 1)}
        >
          Вперёд →
        </button>
      </div>
    </div>
  );
}