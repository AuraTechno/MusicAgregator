import { Megaphone, Send } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import { getBroadcastStats, sendBroadcast } from "../api/admin";
import { ApiError } from "../api/client";
import { Modal } from "../components/Modal";
import styles from "./BroadcastPage.module.css";

const MAX_TITLE = 100;
const MAX_MESSAGE = 2000;

function formatDateTime(value: string | null): string {
  if (!value) return "";
  const d = new Date(value);
  return `${d.toLocaleDateString("ru-RU")} ${d.toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
  })}`;
}

export function BroadcastPage() {
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [userCount, setUserCount] = useState<number | null>(null);
  const [lastBroadcastAt, setLastBroadcastAt] = useState<string | null>(null);
  const [loadingStats, setLoadingStats] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [result, setResult] = useState<{ sent_count: number } | null>(null);

  const loadStats = useCallback(async () => {
    try {
      setFormError(null);
      const stats = await getBroadcastStats();
      setUserCount(stats.user_count);
      setLastBroadcastAt(stats.last_broadcast_at);
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Не удалось загрузить статистику");
    } finally {
      setLoadingStats(false);
    }
  }, []);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  const trimmedTitle = title.trim();
  const trimmedMessage = message.trim();
  const canSubmit =
    trimmedTitle.length > 0 && trimmedMessage.length > 0 && !sending && userCount !== null;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!canSubmit || userCount === null) return;
    setFormError(null);
    setConfirmOpen(true);
  };

  const handleConfirmSend = async () => {
    setSending(true);
    setConfirmOpen(false);
    setFormError(null);
    try {
      const resultData = await sendBroadcast({ title: trimmedTitle, message: trimmedMessage });
      setResult(resultData);
      setTitle("");
      setMessage("");
      await loadStats();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Не удалось отправить рассылку");
    } finally {
      setSending(false);
    }
  };

  return (
    <div>
      <h1 className={styles.title}>Рассылка уведомлений</h1>
      <p className={styles.subtitle}>Отправить уведомление всем пользователям платформы</p>

      {formError && <div className={styles.error}>{formError}</div>}

      {result && (
        <div className={styles.success}>
          <div className={styles.successTitle}>Уведомление успешно отправлено</div>
          <div className={styles.successStats}>
            Отправлено {result.sent_count} уведомлений
          </div>
        </div>
      )}

      <div className={styles.statsRow}>
        <div className={styles.statsCard}>
          <Megaphone size={20} />
          <div>
            <div className={styles.statsValue}>
              {loadingStats ? "—" : userCount}
            </div>
            <div className={styles.statsLabel}>Получат уведомление</div>
          </div>
        </div>
        <div className={styles.statsCard}>
          <Megaphone size={20} />
          <div>
            <div className={styles.statsValue}>
              {lastBroadcastAt ? formatDateTime(lastBroadcastAt) : "—"}
            </div>
            <div className={styles.statsLabel}>Последняя рассылка</div>
          </div>
        </div>
      </div>

      <form className={styles.card} onSubmit={handleSubmit}>
        <label className={styles.field}>
          <span className={styles.label}>Заголовок</span>
          <input
            type="text"
            className={styles.input}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Например: Технические работы"
            maxLength={MAX_TITLE}
            required
          />
          <span className={styles.fieldCaption}>
            {title.length}/{MAX_TITLE} символов
          </span>
        </label>

        <label className={styles.field}>
          <span className={styles.label}>Сообщение</span>
          <textarea
            className={styles.textarea}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="Текст уведомления для всех пользователей…"
            maxLength={MAX_MESSAGE}
            rows={7}
            required
          />
          <span className={styles.fieldCaption}>
            {message.length}/{MAX_MESSAGE} символов · переносы строк сохраняются
          </span>
        </label>

        <div className={styles.footer}>
          <button
            type="submit"
            className={[
              styles.sendButton,
              sending ? styles.sending : "",
            ].join(" ")}
            disabled={!canSubmit}
          >
            <Send size={16} />
            {sending ? "Отправка…" : "Отправить всем"}
          </button>
        </div>
      </form>

      <Modal
        open={confirmOpen}
        onClose={() => !sending && setConfirmOpen(false)}
        title="Подтверждение рассылки"
      >
        <div className={styles.confirmBody}>
          <p>Вы уверены, что хотите отправить уведомление всем пользователям?</p>
          <p className={styles.confirmCount}>
            Будет отправлено {userCount ?? 0} уведомлений
          </p>
        </div>
        <div className={styles.confirmActions}>
          <button
            type="button"
            className={styles.cancelButton}
            onClick={() => setConfirmOpen(false)}
            disabled={sending}
          >
            Отмена
          </button>
          <button
            type="button"
            className={styles.confirmButton}
            onClick={handleConfirmSend}
            disabled={sending}
          >
            {sending ? "Отправка…" : "Отправить"}
          </button>
        </div>
      </Modal>
    </div>
  );
}