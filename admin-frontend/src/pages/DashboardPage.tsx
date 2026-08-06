import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";

import { getStats, type AdminStats } from "../api/admin";
import { ApiError } from "../api/client";
import { Skeleton } from "../components/Skeleton";
import { ClockIcon, MessageIcon, MusicIcon, WalletIcon } from "../components/icons";
import { fadeItem, staggerContainer } from "../lib/motion";
import styles from "./DashboardPage.module.css";

function formatDate(value: string): string {
  const date = new Date(value);
  return `${date.toLocaleDateString("ru-RU")} · ${date.toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
  })}`;
}

function formatMoney(value: number): string {
  return `${value.toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`;
}

const CARD_ICONS = [MusicIcon, ClockIcon, MessageIcon, WalletIcon];

export function DashboardPage() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      setStats(await getStats());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось загрузить статистику");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const cards: { label: string; value: string; hint: string }[] = stats
    ? [
        { label: "Всего релизов", value: String(stats.total_releases), hint: "во всех статусах" },
        { label: "На модерации", value: String(stats.pending_releases), hint: "ждут проверки" },
        { label: "Открытых тикетов", value: String(stats.open_tickets), hint: "в поддержке" },
        { label: "Общий баланс", value: formatMoney(stats.total_balance), hint: "все пользователи" },
      ]
    : [];

  return (
    <div>
      <h1 className={styles.title}>Дашборд</h1>
      <p className={styles.subtitle}>Ключевые показатели сервиса</p>

      {error && <div className={styles.error}>{error}</div>}

      {loading ? (
        <>
          <div className={styles.skeletonGrid}>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className={styles.skeletonCard}>
                <Skeleton width={44} height={44} radius={22} />
                <div className={styles.skeletonLine}>
                  <Skeleton width="60%" height={26} />
                  <Skeleton width="45%" height={14} />
                  <Skeleton width="70%" height={12} />
                </div>
              </div>
            ))}
          </div>
          <div className={styles.skeletonTable}>
            <Skeleton width={200} height={18} />
            <div className={styles.skeletonLine}>
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} height={14} />
              ))}
            </div>
          </div>
        </>
      ) : (
        <>
          <motion.div
            className={styles.grid}
            variants={staggerContainer}
            initial="hidden"
            animate="show"
          >
            {cards.map((card, index) => {
              const Icon = CARD_ICONS[index];
              return (
                <motion.div
                  key={card.label}
                  className={styles.card}
                  variants={fadeItem}
                >
                  <div className={styles.cardIcon}>
                    <Icon size={22} />
                  </div>
                  <div className={styles.cardValue}>{card.value}</div>
                  <div className={styles.cardLabel}>{card.label}</div>
                  <div className={styles.cardHint}>{card.hint}</div>
                </motion.div>
              );
            })}
          </motion.div>

          <section className={styles.tableSection}>
            <h2 className={styles.tableTitle}>Последние транзакции</h2>
            {stats && stats.last_transactions.length === 0 ? (
              <div className={styles.tableEmpty}>Транзакций пока нет</div>
            ) : (
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Дата</th>
                    <th>Описание</th>
                    <th className={styles.alignRight}>Сумма</th>
                  </tr>
                </thead>
                <tbody>
                  {stats?.last_transactions.map((tx) => (
                    <tr key={tx.id}>
                      <td className={styles.muted}>{formatDate(tx.created_at)}</td>
                      <td>{tx.description ?? "—"}</td>
                      <td
                        className={[
                          styles.alignRight,
                          tx.amount >= 0 ? styles.positive : styles.negative,
                        ].join(" ")}
                      >
                        {tx.amount >= 0 ? "+" : "−"}
                        {formatMoney(Math.abs(tx.amount))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </>
      )}
    </div>
  );
}