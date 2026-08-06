import { AnimatePresence, motion } from "framer-motion";
import { CheckCheck, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { ApiError } from "../api/client";
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type NotificationItem,
  type NotificationReadFilter,
} from "../api/notifications";
import { Skeleton } from "../components/ui/Skeleton";
import { notifyNotificationsReadChanged } from "../hooks/useUnreadNotifications";
import { staggerContainer } from "../lib/motion";
import styles from "./NotificationsPage.module.css";

const PAGE_SIZE = 10;

const FILTERS: { key: NotificationReadFilter; label: string }[] = [
  { key: "all", label: "Все" },
  { key: "unread", label: "Непрочитанные" },
  { key: "read", label: "Прочитанные" },
];

const TYPE_LABELS: Record<string, string> = {
  release_status: "Релиз",
  transaction: "Финансы",
  system: "Система",
  moderation: "Модерация",
};

function formatDateTime(value: string): string {
  const d = new Date(value);
  return `${d.toLocaleDateString("ru-RU")} ${d.toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
  })}`;
}

export function NotificationsPage() {
  const [filter, setFilter] = useState<NotificationReadFilter>("all");
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selected, setSelected] = useState<NotificationItem | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    getNotifications(filter, page, PAGE_SIZE)
      .then((data) => {
        setItems(data.items);
        setTotal(data.total);
      })
      .catch((err: unknown) => {
        setError(err instanceof ApiError ? err.message : "Не удалось загрузить уведомления");
      })
      .finally(() => setLoading(false));
  }, [filter, page]);

  useEffect(() => {
    load();
  }, [load]);

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const handleSelectFilter = (next: NotificationReadFilter) => {
    setFilter(next);
    setPage(1);
    setSelected(null);
  };

  const handleRead = (item: NotificationItem) => {
    markNotificationRead(item.id)
      .then(() => {
        setItems((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n)),
        );
        if (selected?.id === item.id) {
          setSelected((curr) => (curr ? { ...curr, is_read: true } : curr));
        }
        notifyNotificationsReadChanged();
      })
      .catch(() => {
        /* ошибку игнорируем, список останется прежним */
      });
  };

  const handleReadAll = () => {
    markAllNotificationsRead()
      .then(() => {
        setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
        if (selected) setSelected((curr) => (curr ? { ...curr, is_read: true } : curr));
        notifyNotificationsReadChanged();
      })
      .catch(() => {
        /* игнорируем */
      });
  };

  const releaseId = selected?.data?.release_id as string | undefined;
  const isTransaction = selected?.type === "transaction";

  return (
    <section className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Уведомления</h1>
          <p className={styles.subtitle}>Статусы релизов, финансовые операции и системные события</p>
        </div>
        <button
          type="button"
          className={styles.readAllButton}
          onClick={handleReadAll}
          disabled={items.every((n) => n.is_read)}
        >
          <CheckCheck size={16} />
          Отметить все как прочитанные
        </button>
      </div>

      <div className={styles.tabs}>
        {FILTERS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            className={[
              styles.tab,
              filter === tab.key ? styles.tabActive : "",
            ].join(" ")}
            onClick={() => handleSelectFilter(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <motion.div
        variants={staggerContainer}
        initial="hidden"
        animate="show"
        className={styles.list}
      >
        {error && <div className={styles.error}>{error}</div>}

        {loading ? (
          <div className={styles.skeletonList}>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} height={72} radius={12} />
            ))}
          </div>
        ) : items.length === 0 ? (
          <p className={styles.empty}>
            {filter === "all" ? "Уведомлений пока нет" : "В этой категории пусто"}
          </p>
        ) : (
          <AnimatePresence initial={false}>
            {items.map((item) => (
              <motion.button
                key={item.id}
                type="button"
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -12 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className={[
                  styles.item,
                  item.is_read ? styles.itemRead : "",
                ].join(" ")}
                onClick={() => setSelected(item)}
              >
                <span className={styles.itemDot} aria-hidden="true" />
                <span className={styles.itemBody}>
                  <span className={styles.itemTitle}>
                    {item.title}
                    <span className={styles.itemType}>
                      {TYPE_LABELS[item.type] ?? item.type}
                    </span>
                  </span>
                  <span className={styles.itemMessage}>
                    {item.message}
                    <span className={styles.itemDate}>{formatDateTime(item.created_at)}</span>
                  </span>
                </span>
              </motion.button>
            ))}
          </AnimatePresence>
        )}
      </motion.div>

      {pageCount > 1 && (
        <div className={styles.pagination}>
          <button
            type="button"
            className={styles.pageBtn}
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            ← Назад
          </button>
          <span className={styles.pageInfo}>
            {page} / {pageCount}
          </span>
          <button
            type="button"
            className={styles.pageBtn}
            disabled={page >= pageCount}
            onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
          >
            Вперёд →
          </button>
        </div>
      )}

      <AnimatePresence>
        {selected && (
          <motion.div
            className={styles.overlay}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={() => setSelected(null)}
          >
            <motion.div
              className={styles.modal}
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
              onMouseDown={(event) => event.stopPropagation()}
              role="dialog"
              aria-modal="true"
            >
              <div className={styles.modalHeader}>
                <div>
                  <h3 className={styles.modalTitle}>{selected.title}</h3>
                  <span className={styles.modalMeta}>
                    {formatDateTime(selected.created_at)} ·{" "}
                    {TYPE_LABELS[selected.type] ?? selected.type}
                  </span>
                </div>
                <button
                  type="button"
                  className={styles.modalClose}
                  onClick={() => setSelected(null)}
                  aria-label="Закрыть"
                >
                  <X size={18} />
                </button>
              </div>

              <div className={styles.modalBody}>
                <p className={styles.modalMessage}>{selected.message}</p>
              </div>

              <div className={styles.modalFooter}>
                {releaseId && (
                  <Link to={`/app/releases/${releaseId}`} className={styles.footerButton}>
                    Перейти к релизу
                  </Link>
                )}
                {isTransaction && (
                  <Link to="/app/wallet" className={styles.footerButton}>
                    Перейти в кошелёк
                  </Link>
                )}
                {!selected.is_read && (
                  <button
                    type="button"
                    className={styles.readButton}
                    onClick={() => handleRead(selected)}
                  >
                    <CheckCheck size={16} />
                    Отметить как прочитанное
                  </button>
                )}
                <button
                  type="button"
                  className={styles.modalCancel}
                  onClick={() => setSelected(null)}
                >
                  Закрыть
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}