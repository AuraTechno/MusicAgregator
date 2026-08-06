import { AnimatePresence, motion } from "framer-motion";
import { Calendar, Check, Clock, Link2, Music2, Search, Send, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  getReleaseDetail,
  getReleases,
  updateRelease,
  type AdminRelease,
  type AdminReleaseDetail,
  type ReleaseStatus,
} from "../api/admin";
import { ApiError } from "../api/client";
import { Modal } from "../components/Modal";
import { Skeleton } from "../components/Skeleton";
import { fadeItem, staggerContainer } from "../lib/motion";
import styles from "./ModerationPage.module.css";

type FilterStatus = ReleaseStatus | "all";

const STATUS_LABELS: Record<ReleaseStatus, string> = {
  draft: "Черновик",
  pending: "На рассмотрении",
  moderation: "На модерации",
  rejected: "Отклонён",
  released: "Опубликован",
};

const PILL_CLASS: Record<ReleaseStatus, string> = {
  draft: styles.pillDraft,
  pending: styles.pillPending,
  moderation: styles.pillModeration,
  rejected: styles.pillRejected,
  released: styles.pillReleased,
};

const TABS: { value: FilterStatus; label: string }[] = [
  { value: "pending", label: "На рассмотрении" },
  { value: "moderation", label: "На модерации" },
  { value: "released", label: "Опубликованные" },
  { value: "rejected", label: "Отклонённые" },
  { value: "draft", label: "Черновики" },
  { value: "all", label: "Все" },
];

function formatDate(value: string | null): string {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function ModerationPage() {
  const [releases, setReleases] = useState<AdminRelease[]>([]);
  const [filter, setFilter] = useState<FilterStatus>("pending");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<"submitted_desc" | "created_desc">("submitted_desc");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [detail, setDetail] = useState<AdminReleaseDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [upc, setUpc] = useState("");
  const [rejectMode, setRejectMode] = useState(false);
  const [reason, setReason] = useState("");
  const [comment, setComment] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const load = useCallback(async (filterValue: FilterStatus, searchValue: string, sortValue: string) => {
    try {
      setError(null);
      setLoading(true);
      setReleases(
        await getReleases({
          status: filterValue === "all" ? null : filterValue,
          search: searchValue.trim() || undefined,
          sort: sortValue as "submitted_desc" | "created_desc",
        }),
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось загрузить релизы");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(filter, search, sort);
  }, [load, filter, search, sort]);

  const handleSearchChange = (value: string) => {
    setSearch(value);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => {
      load(filter, value, sort);
    }, 300);
  };

  useEffect(() => {
    return () => {
      if (searchTimer.current) clearTimeout(searchTimer.current);
    };
  }, []);

  async function openRelease(release: AdminRelease) {
    setDetail(null);
    setModalOpen(true);
    setDetailLoading(true);
    setFormError(null);
    setRejectMode(false);
    setReason("");
    setComment("");
    try {
      const item = await getReleaseDetail(release.id);
      setDetail(item);
      setUpc(item.upc ?? "");
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Не удалось открыть релиз");
    } finally {
      setDetailLoading(false);
    }
  }

  async function changeStatus(target: "moderation" | "released" | "rejected") {
    if (!detail) return;
    if (target === "rejected" && !reason.trim()) {
      setFormError("Причина отказа обязательна");
      return;
    }
    if (target === "released" && !upc.trim()) {
      setFormError("UPC код обязателен при публикации");
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const updated = await updateRelease(detail.id, {
        status: target,
        upc: upc.trim() || null,
        reason: target === "rejected" ? reason.trim() || null : null,
        comment: comment.trim() || null,
      });
      setDetail(updated);
      setUpc(updated.upc ?? "");
      setReason(updated.moderation_comment ?? "");
      setComment("");
      setRejectMode(false);
      load(filter, search, sort);
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Не удалось изменить статус");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <h1 className={styles.title}>Модерация релизов</h1>
      <p className={styles.subtitle}>
        Проверка релизов артистов: от «На рассмотрении» до публикации. Кликните по релизу, чтобы
        открыть детали, ввести UPC и изменить статус.
      </p>

      <div className={styles.toolbar}>
        <div className={styles.searchWrap}>
          <Search className={styles.searchIcon} size={16} />
          <input
            type="text"
            className={styles.search}
            placeholder="Поиск по названию или артисту…"
            value={search}
            onChange={(event) => handleSearchChange(event.target.value)}
          />
        </div>
        <select
          className={styles.sort}
          value={sort}
          onChange={(event) => setSort(event.target.value as typeof sort)}
        >
          <option value="submitted_desc">По дате отправки (новые)</option>
          <option value="created_desc">По дате создания (новые)</option>
        </select>
      </div>

      <div className={styles.tabs} role="tablist">
        {TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={filter === tab.value}
            className={filter === tab.value ? `${styles.tab} ${styles.tabActive}` : styles.tab}
            onClick={() => setFilter(tab.value)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && <div className={styles.error}>{error}</div>}

      {loading ? (
        <div className={styles.skeletonGrid}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className={styles.skeletonCard}>
              <Skeleton width="100%" height={120} radius={12} />
              <Skeleton width="70%" height={16} />
              <Skeleton width="45%" height={13} />
              <Skeleton width={110} height={26} radius={13} />
            </div>
          ))}
        </div>
      ) : releases.length === 0 ? (
        <div className={styles.empty}>
          <Music2 className={styles.emptyIcon} size={40} />
          <p>В этой категории релизов нет.</p>
        </div>
      ) : (
        <motion.ul
          className={styles.grid}
          variants={staggerContainer}
          initial="hidden"
          animate="show"
        >
          <AnimatePresence>
            {releases.map((release) => (
              <motion.li key={release.id} variants={fadeItem} layout exit={{ opacity: 0, scale: 0.95 }}>
                <button type="button" className={styles.card} onClick={() => openRelease(release)}>
                  {release.cover_preview_url || release.cover_url ? (
                    <img
                      className={styles.cover}
                      src={release.cover_preview_url || release.cover_url || ""}
                      alt=""
                    />
                  ) : (
                    <div className={styles.coverPlaceholder}>
                      <Music2 size={26} />
                    </div>
                  )}
                  <span className={styles.cardBody}>
                    <span className={styles.name}>{release.title}</span>
                    <span className={styles.artist}>{release.artist}</span>
                    <span className={styles.meta}>
                      <Calendar size={12} />
                      Отправлен: {formatDate(release.submitted_at)}
                    </span>
                    <span className={[styles.statusPill, PILL_CLASS[release.status] ?? ""].join(" ")}>
                      {STATUS_LABELS[release.status] ?? release.status}
                    </span>
                  </span>
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </motion.ul>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={detail?.title ?? "Релиз"}
        wide
      >
        {detailLoading || !detail ? (
          <div className={styles.modalLoading}>Загрузка деталей…</div>
        ) : (
          <div>
            <div className={styles.media}>
              {detail.cover_preview_url || detail.cover_url ? (
                <img
                  className={styles.modalCover}
                  src={detail.cover_preview_url || detail.cover_url || ""}
                  alt=""
                />
              ) : (
                <div className={styles.modalCoverFallback} />
              )}
              {detail.audio_url ? (
                <audio className={styles.audio} controls src={detail.audio_url} preload="none" />
              ) : (
                <div className={styles.noAudio}>Аудио не загружено</div>
              )}
            </div>

            <div className={styles.facts}>
              <div className={styles.fact}>
                <span className={styles.factLabel}>Исполнитель</span>
                <span className={styles.factValue}>{detail.artist}</span>
              </div>
              <div className={styles.fact}>
                <span className={styles.factLabel}>Жанр</span>
                <span className={styles.factValue}>{detail.genre}</span>
              </div>
              <div className={styles.fact}>
                <span className={styles.factLabel}>Дата отправки</span>
                <span className={styles.factValue}>{formatDate(detail.submitted_at)}</span>
              </div>
              <div className={styles.fact}>
                <span className={styles.factLabel}>Статус</span>
                <span className={[styles.statusPill, PILL_CLASS[detail.status] ?? ""].join(" ")}>
                  {STATUS_LABELS[detail.status] ?? detail.status}
                </span>
              </div>
            </div>

            {detail.tracks.length > 0 && (
              <div className={styles.block}>
                <h3 className={styles.blockTitle}>Треки ({detail.tracks.length})</h3>
                <table className={styles.trackTable}>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Название</th>
                      <th>Артист</th>
                      <th>Автор</th>
                      <th>Композитор</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.tracks.map((track) => (
                      <tr key={track.id}>
                        <td>{track.order_number}</td>
                        <td>{track.title}</td>
                        <td>{track.artist}</td>
                        <td>{track.author}</td>
                        <td>{track.composer}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {detail.collaborators.length > 0 && (
              <div className={styles.block}>
                <h3 className={styles.blockTitle}>Участники</h3>
                <ul className={styles.collabList}>
                  {detail.collaborators.map((collab, index) => (
                    <li key={index} className={styles.collab}>
                      <span>{collab.name}</span>
                      <span className={styles.collabShare}>{collab.share_percent}%</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {detail.files_link && (
              <div className={styles.block}>
                <h3 className={styles.blockTitle}>Файлы</h3>
                <a className={styles.link} href={detail.files_link} target="_blank" rel="noreferrer">
                  <Link2 size={14} />
                  {detail.files_link}
                </a>
              </div>
            )}

            {(detail.vk_link ||
              detail.yandex_music_link ||
              detail.apple_music_link ||
              detail.youtube_music_link ||
              detail.spotify_link) && (
              <div className={styles.block}>
                <h3 className={styles.blockTitle}>Ссылки</h3>
                <ul className={styles.linkList}>
                  {detail.vk_link && (
                    <li><a className={styles.link} href={detail.vk_link} target="_blank" rel="noreferrer">VK</a></li>
                  )}
                  {detail.yandex_music_link && (
                    <li><a className={styles.link} href={detail.yandex_music_link} target="_blank" rel="noreferrer">Яндекс Музыка</a></li>
                  )}
                  {detail.apple_music_link && (
                    <li><a className={styles.link} href={detail.apple_music_link} target="_blank" rel="noreferrer">Apple Music</a></li>
                  )}
                  {detail.youtube_music_link && (
                    <li><a className={styles.link} href={detail.youtube_music_link} target="_blank" rel="noreferrer">YouTube Music</a></li>
                  )}
                  {detail.spotify_link && (
                    <li><a className={styles.link} href={detail.spotify_link} target="_blank" rel="noreferrer">Spotify</a></li>
                  )}
                </ul>
              </div>
            )}

            {detail.pitch && (
              <div className={styles.block}>
                <h3 className={styles.blockTitle}>Питчинг</h3>
                <p className={styles.comment}>{detail.pitch}</p>
              </div>
            )}

            {detail.comment && (
              <div className={styles.block}>
                <h3 className={styles.blockTitle}>Комментарий артиста</h3>
                <p className={styles.comment}>{detail.comment}</p>
              </div>
            )}

            {detail.logs.length > 0 && (
              <div className={styles.block}>
                <h3 className={styles.blockTitle}>История модерации</h3>
                <ul className={styles.logList}>
                  {[...detail.logs].reverse().map((log) => (
                    <li key={log.id} className={styles.logItem}>
                      <Clock size={14} />
                      <span className={styles.logText}>
                        <strong>{log.admin_name ?? "Модератор"}</strong>{" "}
                        {STATUS_LABELS[log.from_status as ReleaseStatus] ?? log.from_status ?? "—"}
                        {" → "}
                        {STATUS_LABELS[log.to_status as ReleaseStatus] ?? log.to_status}
                        <span className={styles.logDate}>{formatDate(log.created_at)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className={styles.form}>
              <h3 className={styles.formTitle}>Действия модератора</h3>

              <label className={styles.field}>
                <span className={styles.fieldLabel}>UPC код</span>
                <input
                  type="text"
                  className={styles.input}
                  value={upc}
                  onChange={(event) => setUpc(event.target.value)}
                  placeholder="Вставьте UPC код, полученный от площадки"
                />
                <span className={styles.hint}>
                  Обязательно при публикации релиза
                </span>
              </label>

              {detail.status === "pending" && (
                <div className={styles.actionGroup}>
                  <button
                    type="button"
                    className={styles.moderateButton}
                    disabled={saving}
                    onClick={() => changeStatus("moderation")}
                  >
                    <Send size={15} />
                    {saving ? "Отправка…" : "Отправить на модерацию площадок"}
                  </button>
                  <button
                    type="button"
                    className={styles.rejectButton}
                    disabled={saving}
                    onClick={() => {
                      setRejectMode(true);
                      setFormError(null);
                    }}
                  >
                    <X size={15} />
                    Отклонить
                  </button>
                </div>
              )}

              {detail.status === "moderation" && (
                <div className={styles.actionGroup}>
                  <button
                    type="button"
                    className={styles.publishButton}
                    disabled={saving}
                    onClick={() => changeStatus("released")}
                  >
                    <Check size={15} />
                    {saving ? "Публикация…" : "Опубликовать на площадках"}
                  </button>
                  <button
                    type="button"
                    className={styles.rejectButton}
                    disabled={saving}
                    onClick={() => {
                      setRejectMode(true);
                      setFormError(null);
                    }}
                  >
                    <X size={15} />
                    Отклонить
                  </button>
                </div>
              )}

              {detail.status === "rejected" && (
                <div className={styles.actionGroup}>
                  <button
                    type="button"
                    className={styles.moderateButton}
                    disabled={saving}
                    onClick={() => changeStatus("moderation")}
                  >
                    <Send size={15} />
                    {saving ? "Отправка…" : "Отправить на модерацию площадок"}
                  </button>
                </div>
              )}

              {(rejectMode || detail.status === "rejected") && (
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>
                    Причина отказа <span className={styles.required}>*</span>
                  </span>
                  <textarea
                    className={styles.textarea}
                    rows={3}
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    placeholder="Опишите, почему релиз отклонён"
                  />
                </label>
              )}

              {rejectMode && (
                <div className={styles.actionGroup}>
                  <button
                    type="button"
                    className={styles.rejectConfirmButton}
                    disabled={saving}
                    onClick={() => changeStatus("rejected")}
                  >
                    <X size={15} />
                    {saving ? "Сохранение…" : "Подтвердить отклонение"}
                  </button>
                  <button
                    type="button"
                    className={styles.closeButton}
                    disabled={saving}
                    onClick={() => {
                      setRejectMode(false);
                      setFormError(null);
                    }}
                  >
                    Отмена
                  </button>
                </div>
              )}

              <label className={styles.field}>
                <span className={styles.fieldLabel}>Комментарий модератора</span>
                <textarea
                  className={styles.textarea}
                  rows={3}
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                  placeholder="Внутренний комментарий (не виден артисту)"
                />
              </label>

              {formError && <div className={styles.formError}>{formError}</div>}

              <div className={styles.actions}>
                <button type="button" className={styles.closeButton} onClick={() => setModalOpen(false)}>
                  <X size={15} />
                  Закрыть
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
