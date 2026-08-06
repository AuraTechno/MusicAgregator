import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";

import {
  createTicket,
  getTicketDetail,
  listTickets,
  replyTicket,
  TICKET_STATUS_LABELS,
  type Ticket,
  type TicketDetail,
} from "../api/tickets";
import { ApiError } from "../api/client";
import { Button } from "../components/ui/Button";
import { Skeleton } from "../components/ui/Skeleton";
import { SendIcon, SupportIcon } from "../components/icons";
import styles from "./SupportPage.module.css";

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

export function SupportPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Модал создания тикета
  const [createOpen, setCreateOpen] = useState(false);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Диалог переписки
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<TicketDetail | null>(null);
  const [replyText, setReplyText] = useState("");
  const [sending, setSending] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  const refresh = useCallback(() => {
    listTickets()
      .then(setTickets)
      .catch((err: unknown) =>
        setError(err instanceof ApiError ? err.message : "Не удалось загрузить тикеты"),
      )
      .finally(() => setLoading(false));
  }, []);

  // Первичная загрузка и автообновление раз в 10 секунд
  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 10000);
    return () => clearInterval(id);
  }, [refresh]);

  async function handleCreateTicket(event: FormEvent) {
    event.preventDefault();
    setCreating(true);
    setCreateError(null);
    try {
      const created = await createTicket({ subject, message });
      setTickets((prev) => [created, ...prev.filter((t) => t.id !== created.id)]);
      setCreateOpen(false);
      setSubject("");
      setMessage("");
    } catch (err) {
      setCreateError(err instanceof ApiError ? err.message : "Не удалось создать тикет");
    } finally {
      setCreating(false);
    }
  }

  async function openTicket(ticketId: string) {
    setSelectedId(ticketId);
    try {
      const data = await getTicketDetail(ticketId);
      setDetail(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось загрузить тикет");
      setSelectedId(null);
    }
  }

  function closeDialog() {
    setSelectedId(null);
    setDetail(null);
    setReplyText("");
  }

  // Поддержание автопрокрутки истории сообщений
  useEffect(() => {
    const node = dialogRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [detail]);

  async function handleSendReply() {
    if (!selectedId || !replyText.trim()) return;
    setSending(true);
    try {
      const updated = await replyTicket(selectedId, replyText.trim());
      setDetail(updated);
      setReplyText("");
      setTickets((prev) =>
        prev.map((t) => (t.id === updated.id ? updated : t)),
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось отправить ответ");
    } finally {
      setSending(false);
    }
  }

  return (
    <section className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Поддержка</h1>
          <p className={styles.subtitle}>Помощь и обращения в службу поддержки</p>
        </div>
        <Button variant="primary" onClick={() => setCreateOpen(true)}>
          <SupportIcon size={16} />
          Создать тикет
        </Button>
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
        <div className={styles.empty}>У вас пока нет обращений. Создайте первый тикет!</div>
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
              onClick={() => openTicket(ticket.id)}
              disabled={selectedId === ticket.id}
            >
              <span className={styles.urgentStripe} aria-hidden />
              <div className={styles.cardBody}>
                <div className={styles.cardTop}>
                  <span className={styles.cardSubject}>{ticket.subject}</span>
                  <span
                    className={`${styles.badge} ${styles[`status${ticket.status}`]}`}
                  >
                    {TICKET_STATUS_LABELS[ticket.status] ?? ticket.status}
                  </span>
                </div>
                <p className={styles.cardPreview}>{snippet(ticket.message)}</p>
                <div className={styles.cardMeta}>
                  <span>Создан {formatDate(ticket.created_at)}</span>
                  {ticket.is_urgent && <span className={styles.urgentTag}>Срочный</span>}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Создание тикета */}
      {createOpen && (
        <div className={styles.overlay} onMouseDown={() => setCreateOpen(false)}>
          <div
            className={styles.modal}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <h2 className={styles.modalTitle}>Новый тикет</h2>
              <button
                type="button"
                className={styles.close}
                onClick={() => setCreateOpen(false)}
                aria-label="Закрыть"
              >
                ×
              </button>
            </div>
            <form onSubmit={handleCreateTicket}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="ticket-subject">
                  Тема
                </label>
                <input
                  id="ticket-subject"
                  className={styles.input}
                  value={subject}
                  onChange={(event) => setSubject(event.target.value)}
                  placeholder="Коротко о проблеме"
                  maxLength={255}
                  required
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="ticket-message">
                  Сообщение
                </label>
                <textarea
                  id="ticket-message"
                  className={styles.textarea}
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  placeholder="Опишите проблему подробнее…"
                  rows={5}
                  required
                />
              </div>
              {createError && <div className={styles.modalError}>{createError}</div>}
              <div className={styles.modalFooter}>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={creating || !subject.trim() || !message.trim()}
                >
                  {creating ? "Отправка…" : "Отправить"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Диалог переписки */}
      {selectedId && (
        <div className={styles.overlay} onMouseDown={closeDialog}>
          <div
            className={`${styles.modal} ${styles.dialogModal}`}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <h2 className={styles.modalTitle}>{detail?.subject ?? "Тикет"}</h2>
              <div className={styles.modalHeaderRight}>
                {detail && (
                  <span
                    className={`${styles.badge} ${styles[`badge${detail.status}`]}`}
                  >
                    {TICKET_STATUS_LABELS[detail.status] ?? detail.status}
                  </span>
                )}
                <button
                  type="button"
                  className={styles.close}
                  onClick={closeDialog}
                  aria-label="Закрыть"
                >
                  ×
                </button>
              </div>
            </div>

            <div ref={dialogRef} className={styles.dialogBody}>
              {!detail ? (
                <div className={styles.dialogLoading}>Загрузка переписки…</div>
              ) : (
                <>
                  {detail.is_urgent && (
                    <div className={styles.urgentNotice}>
                      ⚠️ Тикет отмечен как срочный — укажите это в теме ответа.
                    </div>
                  )}
                  {detail.messages.map((item) => (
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
                          styles[
                            item.is_from_staff ? "bubbleStaff" : "bubbleUser"
                          ],
                        ].join(" ")}
                      >
                        <div className={styles.bubbleHeader}>
                          <span className={styles.bubbleAuthor}>
                            {item.is_from_staff
                              ? "Поддержка"
                              : (item.author_name ?? "Вы")}
                          </span>
                          <span className={styles.bubbleTime}>
                            {formatDate(item.created_at)}
                          </span>
                        </div>
                        <p className={styles.bubbleText}>{item.message}</p>
                      </div>
                    </div>
                  ))}
                </>
              )}
            </div>

            <div className={styles.replyArea}>
              <textarea
                className={styles.replyInput}
                value={replyText}
                onChange={(event) => setReplyText(event.target.value)}
                placeholder="Ваш ответ…"
                rows={2}
              />
              <button
                type="button"
                className={styles.sendButton}
                onClick={handleSendReply}
                disabled={sending || !replyText.trim()}
              >
                <SendIcon size={16} />
                {sending ? "Отправка…" : "Ответить"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}