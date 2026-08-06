import { useCallback, useEffect, useRef, useState } from "react";

import {
  getTicketDetail,
  listTickets,
  replyTicket,
  TICKET_STATUS_LABELS,
  TICKET_STATUS_LIST,
  updateTicketStatus,
  type Ticket,
  type TicketDetail,
  type TicketStatus,
} from "../api/admin";
import { ApiError } from "../api/client";
import { Modal } from "../components/Modal";
import { Skeleton } from "../components/Skeleton";
import styles from "./SupportPage.module.css";

type StatusFilter = TicketStatus | "all";

const FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "Все" },
  { value: "created", label: "Создан" },
  { value: "in_work", label: "В работе" },
  { value: "answered", label: "Отвечен" },
];

function formatDate(value: string): string {
  const d = new Date(value);
  return `${d.toLocaleDateString("ru-RU")} ${d.toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
  })}`;
}

function snippet(message: string): string {
  return message.length > 100 ? `${message.slice(0, 100)}…` : message;
}

function StatusBadge({ status }: { status: TicketStatus }) {
  return (
    <span className={`${styles.badge} ${styles[`badge${status}`]}`}>
      {TICKET_STATUS_LABELS[status] ?? status}
    </span>
  );
}

export function SupportPage() {
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Модалка тикета
  const [active, setActive] = useState<TicketDetail | null>(null);
  const [activeLoading, setActiveLoading] = useState(false);
  const [activeError, setActiveError] = useState<string | null>(null);
  const [selectedStatus, setSelectedStatus] = useState<TicketStatus>("created");
  const [statusSaving, setStatusSaving] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [sending, setSending] = useState(false);
  const messagesRef = useRef<HTMLDivElement>(null);

  const load = useCallback((statusFilter: StatusFilter) => {
    setLoading(true);
    setError(null);
    listTickets(statusFilter === "all" ? null : statusFilter)
      .then(setTickets)
      .catch((err: unknown) =>
        setError(err instanceof ApiError ? err.message : "Не удалось загрузить тикеты"),
      )
      .finally(() => setLoading(false));
  }, []);

  // Первичная загрузка и автообновление каждые 10 секунд
  useEffect(() => {
    load(filter);
    const id = setInterval(() => load(filter), 10000);
    return () => clearInterval(id);
  }, [load, filter]);

  // Прокрутка истории сообщений вниз
  useEffect(() => {
    const node = messagesRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [active]);

  async function openTicket(ticket: Ticket) {
    setActiveLoading(true);
    setActiveError(null);
    try {
      const detail = await getTicketDetail(ticket.id);
      setActive(detail);
      setSelectedStatus(detail.status);
      setReplyText("");
    } catch (err) {
      setActiveError(err instanceof ApiError ? err.message : "Не удалось загрузить тикет");
    } finally {
      setActiveLoading(false);
    }
  }

  async function handleStatusChange(next: TicketStatus) {
    if (!active) return;
    const previous = selectedStatus;
    setSelectedStatus(next);
    setStatusSaving(true);
    try {
      const updated = await updateTicketStatus(active.id, next);
      setActive((prev) => (prev ? { ...prev, status: updated.status } : prev));
      setTickets((prev) =>
        prev.map((t) => (t.id === updated.id ? updated : t)),
      );
    } catch (err) {
      setSelectedStatus(previous);
      setActiveError(err instanceof ApiError ? err.message : "Не удалось изменить статус");
    } finally {
      setStatusSaving(false);
    }
  }

  async function handleReply() {
    if (!active || !replyText.trim()) return;
    setSending(true);
    try {
      const updated = await replyTicket(active.id, replyText.trim());
      setActive(updated);
      setSelectedStatus(updated.status);
      setReplyText("");
      setTickets((prev) =>
        prev.map((t) => (t.id === updated.id ? updated : t)),
      );
    } catch (err) {
      setActiveError(err instanceof ApiError ? err.message : "Не удалось отправить ответ");
    } finally {
      setSending(false);
    }
  }

  return (
    <div>
      <h1 className={styles.pageTitle}>Поддержка</h1>
      <p className={styles.pageSubtitle}>Тикеты пользователей и переписка</p>

      <div className={styles.filters}>
        {FILTERS.map((item) => (
          <button
            key={item.value}
            type="button"
            className={[
              styles.filter,
              filter === item.value ? styles.filterActive : "",
            ].join(" ")}
            onClick={() => setFilter(item.value)}
          >
            {item.label}
            <span className={styles.filterCount}>
              {item.value === "all"
                ? ""
                : tickets.filter((t) => t.status === item.value).length}
            </span>
          </button>
        ))}
      </div>

      {error && <div className={styles.error}>{error}</div>}

      {loading ? (
        <div className={styles.skeletonList}>
          {[0, 1, 2].map((i) => (
            <div key={i} className={styles.skeletonCard}>
              <Skeleton width="55%" height={17} />
              <div className={styles.skeletonLine}>
                <Skeleton height={13} />
                <Skeleton width="75%" height={13} />
                <Skeleton width="40%" height={11} />
              </div>
            </div>
          ))}
        </div>
      ) : tickets.length === 0 ? (
        <div className={styles.empty}>Нет тикетов в этой категории</div>
      ) : (
        <div className={styles.list}>
          {tickets.map((ticket) => (
            <button
              key={ticket.id}
              type="button"
              className={[
                styles.card,
                ticket.is_urgent ? styles.cardUrgent : "",
                styles.cardAppear,
              ]
                .filter(Boolean)
                .join(" ")}
              onClick={() => openTicket(ticket)}
            >
              <span className={styles.urgentStripe} aria-hidden />
              <div className={styles.cardBody}>
                <div className={styles.cardTop}>
                  <span className={styles.cardSubject}>{ticket.subject}</span>
                  <StatusBadge status={ticket.status} />
                </div>
                <p className={styles.cardPreview}>{snippet(ticket.message)}</p>
                <div className={styles.cardMeta}>
                  <span className={styles.cardUser}>
                    {ticket.user.artist_name ?? "—"} · {ticket.user.email}
                  </span>
                  <span>Обновлён {formatDate(ticket.updated_at)}</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      <Modal
        open={active !== null}
        onClose={() => setActive(null)}
        title={active?.subject ?? "Тикет"}
        wide
      >
        {activeLoading ? (
          <div className={styles.modalLoading}>Загрузка переписки…</div>
        ) : active ? (
          <>
            {activeError && <div className={styles.error}>{activeError}</div>}

            <div className={styles.infoGrid}>
              <div className={styles.infoCell}>
                <span className={styles.infoLabel}>Пользователь</span>
                <span className={styles.infoValue}>
                  {active.user.artist_name ?? "—"}
                </span>
                <span className={styles.infoSub}>{active.user.email}</span>
              </div>
              <div className={styles.infoCell}>
                <span className={styles.infoLabel}>Создан</span>
                <span className={styles.infoValue}>{formatDate(active.created_at)}</span>
              </div>
              <div className={styles.infoCell}>
                <span className={styles.infoLabel}>Статус</span>
                <StatusBadge status={active.status} />
              </div>
              <div className={styles.infoCell}>
                <span className={styles.infoLabel}>Приоритет</span>
                <span className={active.is_urgent ? styles.urgentTag : ""}>
                  {active.is_urgent ? "⚠️ Срочный" : "Обычный"}
                </span>
              </div>
            </div>

            <div className={styles.originalMessage}>
              <span className={styles.infoLabel}>Первое сообщение</span>
              <p className={styles.originalText}>{active.message}</p>
            </div>

            <div className={styles.messagesTitle}>История сообщений</div>
            <div ref={messagesRef} className={styles.messages}>
              {active.messages.map((item) => (
                <div
                  key={item.id}
                  className={[
                    styles.bubbleRow,
                    item.is_from_staff ? styles.staffRow : styles.userRow,
                  ].join(" ")}
                >
                  <div
                    className={[
                      styles.bubble,
                      styles[item.is_from_staff ? "bubbleStaff" : "bubbleUser"],
                    ].join(" ")}
                  >
                    <div className={styles.bubbleHeader}>
                      <span className={styles.bubbleAuthor}>
                        {item.is_from_staff ? "Сотрудник" : (item.author_name ?? "Пользователь")}
                      </span>
                      <span className={styles.bubbleTime}>
                        {formatDate(item.created_at)}
                      </span>
                    </div>
                    <p className={styles.bubbleText}>{item.message}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className={styles.controls}>
              <label className={styles.statusField}>
                <span className={styles.infoLabel}>Статус тикета</span>
                <select
                  className={styles.select}
                  value={selectedStatus}
                  disabled={statusSaving}
                  onChange={(event) =>
                    handleStatusChange(event.target.value as TicketStatus)
                  }
                >
                  {TICKET_STATUS_LIST.map((value) => (
                    <option key={value} value={value}>
                      {TICKET_STATUS_LABELS[value]}
                    </option>
                  ))}
                </select>
              </label>

              <div className={styles.replyBox}>
                <textarea
                  className={styles.replyInput}
                  value={replyText}
                  onChange={(event) => setReplyText(event.target.value)}
                  placeholder="Ответ пользователю…"
                  rows={3}
                />
                <button
                  type="button"
                  className={styles.replyButton}
                  onClick={handleReply}
                  disabled={sending || !replyText.trim()}
                >
                  {sending ? "Отправка…" : "Ответить"}
                </button>
              </div>
            </div>
          </>
        ) : null}
      </Modal>
    </div>
  );
}