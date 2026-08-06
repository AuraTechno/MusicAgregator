import { AnimatePresence, motion } from "framer-motion";
import { Eye, Pencil, Search, Trash2, X, XCircle } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  banUser,
  deletePlatformUser,
  deleteUserRelease,
  getPlatformUserDetail,
  getPlatformUserReleases,
  listPlatformUsers,
  unbanUser,
  updateUserRelease,
  type PlatformRelease,
  type PlatformUser,
  type PlatformUserDetail,
  type PlatformUserStatus,
  type ReleaseStatus,
} from "../api/admin";
import { ApiError } from "../api/client";
import { Skeleton } from "../components/Skeleton";
import styles from "./UsersPage.module.css";

const RELEASE_STATUS_LABELS: Record<string, string> = {
  draft: "Черновик",
  pending: "На рассмотрении",
  moderation: "На модерации",
  rejected: "Отклонён",
  released: "Опубликован",
};

const BAN_DURATIONS: { value: string; label: string }[] = [
  { value: "1", label: "1 день" },
  { value: "3", label: "3 дня" },
  { value: "7", label: "7 дней" },
  { value: "30", label: "30 дней" },
  { value: "forever", label: "Навсегда" },
];

function formatDate(value: string | null): string {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("ru-RU");
}

function formatDateTime(value: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  return `${d.toLocaleDateString("ru-RU")} ${d.toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
  })}`;
}

function isBanned(user: PlatformUser | PlatformUserDetail): boolean {
  return (
    user.ban_reason != null &&
    (user.banned_until == null || new Date(user.banned_until) > new Date())
  );
}

type Tab = "main" | "releases" | "transactions" | "tickets";

interface UserModalProps {
  user: PlatformUser | null;
  detail: PlatformUserDetail | null;
  detailLoading: boolean;
  tab: Tab;
  setTab: (tab: Tab) => void;
  releases: PlatformRelease[];
  releaseFilter: ReleaseStatus | "all";
  onReleaseFilter: (value: ReleaseStatus | "all") => void;
  editingRelease: PlatformRelease | null;
  editForm: { title: string; genre: string; status: ReleaseStatus };
  setEditForm: (form: { title: string; genre: string; status: ReleaseStatus }) => void;
  onStartEdit: (release: PlatformRelease) => void;
  onSaveEdit: () => void;
  onReject: (release: PlatformRelease) => void;
  onDeleteRelease: (release: PlatformRelease) => void;
  viewingRelease: string | null;
  setViewingRelease: (id: string | null) => void;
  releasesError: string | null;
  onOpenBan: () => void;
  onUnban: () => void;
  onDeleteUser: (user: PlatformUser) => void;
  onClose: () => void;
}

function UserModal(props: UserModalProps) {
  const {
    user, detail, detailLoading, tab, setTab, releases, releaseFilter, onReleaseFilter,
    editingRelease, editForm, setEditForm, onStartEdit, onSaveEdit, onReject,
    onDeleteRelease, viewingRelease, setViewingRelease, releasesError,
    onOpenBan, onUnban, onDeleteUser, onClose,
  } = props;

  if (!user) return null;
  const banned = isBanned(detail ?? user);

  return (
    <motion.div
      className={styles.overlay}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      onMouseDown={onClose}
    >
      <motion.div
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        initial={{ opacity: 0, scale: 0.9, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 6 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className={styles.modalHeader}>
          <div className={styles.modalUser}>
            <span className={styles.avatar}>{user.first_name?.[0] ?? "?"}</span>
            <div>
              <h2 className={styles.modalTitle}>{user.full_name ?? user.email}</h2>
              <div className={styles.modalEmail}>{user.email}</div>
            </div>
          </div>
          <div className={styles.modalHeaderActions}>
            {banned ? (
              <button type="button" className={styles.unbanBtn} onClick={onUnban}>
                Разбанить
              </button>
            ) : (
              <button type="button" className={styles.banBtn} onClick={onOpenBan}>
                Забанить
              </button>
            )}
            <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="Закрыть">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className={styles.tabs}>
          {(
            [
              ["main", "Основная информация"],
              ["releases", `Релизы (${releases.length})`],
              ["transactions", "Транзакции"],
              ["tickets", "Тикеты"],
            ] as [Tab, string][]
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={tab === value ? `${styles.tab} ${styles.tabActive}` : styles.tab}
              onClick={() => setTab(value)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className={styles.modalBody}>
          {detailLoading && <Skeleton height={160} radius={10} />}

          {!detailLoading && tab === "main" && detail && (
            <div className={styles.infoGrid}>
              <div className={styles.infoItem}>
                <span className={styles.infoLabel}>Имя</span>
                <span>{detail.first_name ?? "—"}</span>
              </div>
              <div className={styles.infoItem}>
                <span className={styles.infoLabel}>Фамилия</span>
                <span>{detail.last_name ?? "—"}</span>
              </div>
              <div className={styles.infoItem}>
                <span className={styles.infoLabel}>Отчество</span>
                <span>{detail.middle_name ?? "—"}</span>
              </div>
              <div className={styles.infoItem}>
                <span className={styles.infoLabel}>Псевдоним</span>
                <span>{detail.artist_name ?? "—"}</span>
              </div>
              <div className={styles.infoItem}>
                <span className={styles.infoLabel}>Email</span>
                <span>{detail.email}</span>
              </div>
              <div className={styles.infoItem}>
                <span className={styles.infoLabel}>Дата рождения</span>
                <span>{formatDate(detail.birth_date)}</span>
              </div>
              <div className={styles.infoItem}>
                <span className={styles.infoLabel}>IP (последний)</span>
                <span className={styles.mono}>{detail.last_ip ?? "—"}</span>
              </div>
              <div className={styles.infoItem}>
                <span className={styles.infoLabel}>Регистрация</span>
                <span>{formatDateTime(detail.created_at)}</span>
              </div>
              <div className={styles.infoItem}>
                <span className={styles.infoLabel}>Статус</span>
                {banned ? (
                  <span className={styles.statusBanned}>
                    <span className={styles.dot} /> Забанен
                  </span>
                ) : (
                  <span className={styles.statusActive}>
                    <span className={styles.dot} /> Активен
                  </span>
                )}
              </div>
              {detail.ban_reason && (
                <div className={styles.infoItem}>
                  <span className={styles.infoLabel}>Причина бана</span>
                  <span>{detail.ban_reason}</span>
                </div>
              )}
              {detail.banned_until && (
                <div className={styles.infoItem}>
                  <span className={styles.infoLabel}>До</span>
                  <span>{formatDateTime(detail.banned_until)}</span>
                </div>
              )}
            </div>
          )}

          {!detailLoading && tab === "releases" && (
            <div className={styles.releasesBlock}>
              <div className={styles.releasesToolbar}>
                <select
                  className={styles.smallSelect}
                  value={releaseFilter}
                  onChange={(e) => onReleaseFilter(e.target.value as ReleaseStatus | "all")}
                >
                  <option value="all">Все статусы</option>
                  {(Object.keys(RELEASE_STATUS_LABELS) as ReleaseStatus[]).map((status) => (
                    <option key={status} value={status}>
                      {RELEASE_STATUS_LABELS[status]}
                    </option>
                  ))}
                </select>
              </div>

              {releasesError && <div className={styles.formError}>{releasesError}</div>}

              {releases.length === 0 && (
                <div className={styles.empty}>Релизов нет</div>
              )}

              <div className={styles.releaseList}>
                {releases.map((release) => (
                  <div key={release.id} className={styles.releaseCard}>
                    <div className={styles.releaseHead}>
                      <div className={styles.releaseTitle}>{release.title}</div>
                      <span className={`${styles.statusBadge} ${styles[`status_${release.status}`]}`}>
                        {RELEASE_STATUS_LABELS[release.status] ?? release.status}
                      </span>
                    </div>
                    <div className={styles.releaseMeta}>
                      {release.artist} · {release.genre} · {formatDate(release.created_at)}
                    </div>

                    {editingRelease?.id === release.id ? (
                      <div className={styles.editForm}>
                        <div className={styles.editRow}>
                          <label className={styles.editField}>
                            <span className={styles.infoLabel}>Название</span>
                            <input
                              className={styles.input}
                              value={editForm.title}
                              onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                            />
                          </label>
                          <label className={styles.editField}>
                            <span className={styles.infoLabel}>Жанр</span>
                            <input
                              className={styles.input}
                              value={editForm.genre}
                              onChange={(e) => setEditForm({ ...editForm, genre: e.target.value })}
                            />
                          </label>
                          <label className={styles.editField}>
                            <span className={styles.infoLabel}>Статус</span>
                            <select
                              className={styles.input}
                              value={editForm.status}
                              onChange={(e) =>
                                setEditForm({ ...editForm, status: e.target.value as ReleaseStatus })
                              }
                            >
                              {(Object.keys(RELEASE_STATUS_LABELS) as ReleaseStatus[]).map((s) => (
                                <option key={s} value={s}>
                                  {RELEASE_STATUS_LABELS[s]}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>
                        <div className={styles.editActions}>
                          <button type="button" className={styles.saveBtn} onClick={onSaveEdit}>
                            Сохранить
                          </button>
                          <button
                            type="button"
                            className={styles.cancelBtn}
                            onClick={() => onStartEdit(release)}
                          >
                            Отмена
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className={styles.releaseActions}>
                        <button
                          type="button"
                          className={styles.actionBtn}
                          onClick={() =>
                            setViewingRelease(viewingRelease === release.id ? null : release.id)
                          }
                        >
                          <Eye size={14} /> Просмотреть
                        </button>
                        <button type="button" className={styles.actionBtn} onClick={() => onStartEdit(release)}>
                          <Pencil size={14} /> Редактировать
                        </button>
                        <button type="button" className={`${styles.actionBtn} ${styles.actionDanger}`} onClick={() => onReject(release)}>
                          <XCircle size={14} /> Отклонить
                        </button>
                        <button type="button" className={`${styles.actionBtn} ${styles.actionDanger}`} onClick={() => onDeleteRelease(release)}>
                          <Trash2 size={14} /> Удалить
                        </button>
                      </div>
                    )}

                    <AnimatePresence>
                      {viewingRelease === release.id && (
                        <motion.div
                          className={styles.releaseView}
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.2 }}
                        >
                          {release.cover_url && (
                            <img
                              className={styles.releaseCover}
                              src={release.cover_url}
                              alt={release.title}
                            />
                          )}
                          <div className={styles.releaseViewInfo}>
                            <div><span className={styles.infoLabel}>ID:</span> {release.id}</div>
                            <div><span className={styles.infoLabel}>Аудио:</span> {release.audio_url ? "есть" : "нет"}</div>
                            <div><span className={styles.infoLabel}>Статус:</span> {RELEASE_STATUS_LABELS[release.status]}</div>
                            <div><span className={styles.infoLabel}>Создан:</span> {formatDateTime(release.created_at)}</div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                ))}
              </div>
            </div>
          )}

          {!detailLoading && tab === "transactions" && (
            detail && detail.transactions.length === 0 ? (
              <div className={styles.empty}>Транзакций нет</div>
            ) : (
              <div className={styles.simpleList}>
                {detail?.transactions.map((txn) => (
                  <div key={txn.id} className={styles.simpleRow}>
                    <span className={txn.amount >= 0 ? styles.amountPos : styles.amountNeg}>
                      {txn.amount >= 0 ? "+" : "−"}
                      {Math.abs(txn.amount).toLocaleString("ru-RU", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}{" "}
                      $
                    </span>
                    <span className={styles.simpleMain}>
                      {txn.release_title ?? txn.tx_type}
                      {txn.description && <span className={styles.simpleDesc}> · {txn.description}</span>}
                    </span>
                    <span className={styles.simpleDate}>{formatDateTime(txn.created_at)}</span>
                  </div>
                ))}
              </div>
            )
          )}

          {!detailLoading && tab === "tickets" && (
            detail && detail.tickets.length === 0 ? (
              <div className={styles.empty}>Тикетов нет</div>
            ) : (
              <div className={styles.simpleList}>
                {detail?.tickets.map((ticket) => (
                  <div key={ticket.id} className={styles.simpleRow}>
                    <span className={styles.simpleMain}>
                      <strong>{ticket.subject}</strong>
                      <span className={styles.simpleDesc}>{ticket.message}</span>
                    </span>
                    <span className={`${styles.statusBadge} ${styles[`ticket_${ticket.status}`] ?? ""}`}>
                      {ticket.status}
                    </span>
                    <span className={styles.simpleDate}>{formatDateTime(ticket.created_at)}</span>
                  </div>
                ))}
              </div>
            )
          )}
        </div>

        <div className={styles.modalFooter}>
          <button
            type="button"
            className={`${styles.actionBtn} ${styles.actionDanger}`}
            onClick={() => onDeleteUser(user)}
          >
            <Trash2 size={14} /> Удалить пользователя
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

interface ConfirmModalProps {
  open: boolean;
  title: string;
  text: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

function ConfirmModal({ open, title, text, confirmLabel, onConfirm, onCancel }: ConfirmModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className={styles.overlaySmall}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onMouseDown={onCancel}
        >
          <motion.div
            className={styles.confirmModal}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onMouseDown={(e) => e.stopPropagation()}
            role="alertdialog"
            aria-modal="true"
          >
            <h3 className={styles.confirmTitle}>{title}</h3>
            <p className={styles.confirmText}>{text}</p>
            <div className={styles.confirmActions}>
              <button type="button" className={styles.cancelBtn} onClick={onCancel}>
                Отмена
              </button>
              <button type="button" className={styles.dangerBtn} onClick={onConfirm}>
                {confirmLabel}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function UsersPage() {
  const [users, setUsers] = useState<PlatformUser[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<PlatformUserStatus>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const searchTimer = useRef<number | undefined>(undefined);

  const [selected, setSelected] = useState<PlatformUser | null>(null);
  const [detail, setDetail] = useState<PlatformUserDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [tab, setTab] = useState<Tab>("main");

  const [releases, setReleases] = useState<PlatformRelease[]>([]);
  const [releaseFilter, setReleaseFilter] = useState<ReleaseStatus | "all">("all");
  const [editingRelease, setEditingRelease] = useState<PlatformRelease | null>(null);
  const [editForm, setEditForm] = useState({ title: "", genre: "", status: "draft" as ReleaseStatus });
  const [viewingRelease, setViewingRelease] = useState<string | null>(null);
  const [releasesError, setReleasesError] = useState<string | null>(null);

  const [banOpen, setBanOpen] = useState(false);
  const [banReason, setBanReason] = useState("");
  const [banDuration, setBanDuration] = useState("7");
  const [banSaving, setBanSaving] = useState(false);
  const [banError, setBanError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<PlatformRelease | null>(null);
  const [deleteUserTarget, setDeleteUserTarget] = useState<PlatformUser | null>(null);

  const pageSize = 20;

  const load = useCallback(async () => {
    window.clearTimeout(searchTimer.current);
    searchTimer.current = window.setTimeout(async () => {
      try {
        setLoading(true);
        setError(null);
        const data = await listPlatformUsers({ q: search, status: statusFilter, page, page_size: pageSize });
        setUsers(data.items);
        setTotal(data.total);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Не удалось загрузить пользователей");
      } finally {
        setLoading(false);
      }
    }, search ? 300 : 0);
  }, [search, statusFilter, page]);

  useEffect(() => {
    void load();
    return () => window.clearTimeout(searchTimer.current);
  }, [load]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const loadReleases = useCallback(async (userId: string, status: ReleaseStatus | "all" | null) => {
    setReleasesError(null);
    try {
      const rows = await getPlatformUserReleases(userId, status === "all" || status === null ? null : status);
      setReleases(rows);
    } catch (err) {
      setReleasesError(err instanceof ApiError ? err.message : "Не удалось загрузить релизы");
      setReleases([]);
    }
  }, []);

  function openUser(user: PlatformUser) {
    setSelected(user);
    setTab("main");
    setDetail(null);
    setDetailLoading(true);
    setEditingRelease(null);
    setViewingRelease(null);
    setReleaseFilter("all");
    setReleases([]);
    getPlatformUserDetail(user.id)
      .then((data) => setDetail(data))
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : "Не удалось загрузить данные"),
      )
      .finally(() => setDetailLoading(false));
    void loadReleases(user.id, null);
  }

  function closeUserModal() {
    if (banOpen) return;
    setSelected(null);
    setDetail(null);
    setEditingRelease(null);
    setViewingRelease(null);
  }

  function handleReleaseFilter(value: ReleaseStatus | "all") {
    setReleaseFilter(value);
    if (selected) void loadReleases(selected.id, value);
  }

  function startEdit(release: PlatformRelease) {
    setEditingRelease(release);
    setViewingRelease(null);
    setEditForm({ title: release.title, genre: release.genre, status: release.status });
  }

  async function saveEdit() {
    if (!selected || !editingRelease) return;
    setReleasesError(null);
    try {
      await updateUserRelease(selected.id, editingRelease.id, {
        title: editForm.title.trim(),
        genre: editForm.genre.trim(),
        status: editForm.status,
      });
      setToast("Релиз обновлён");
      const updated = { ...editingRelease, ...editForm, title: editForm.title.trim(), genre: editForm.genre.trim() };
      setReleases((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setEditingRelease(null);
    } catch (err) {
      setReleasesError(err instanceof ApiError ? err.message : "Не удалось обновить релиз");
    }
  }

  async function rejectRelease(release: PlatformRelease) {
    if (!selected) return;
    try {
      await updateUserRelease(selected.id, release.id, { status: "rejected" });
      setToast(`Релиз «${release.title}» отклонён`);
      if (selected) await loadReleases(selected.id, releaseFilter);
    } catch (err) {
      setToast(err instanceof ApiError ? err.message : "Не удалось отклонить релиз");
    }
  }

  async function confirmDeleteRelease() {
    if (!selected || !deleteTarget) return;
    try {
      await deleteUserRelease(selected.id, deleteTarget.id);
      setToast(`Релиз «${deleteTarget.title}» удалён`);
      setDeleteTarget(null);
      if (selected) await loadReleases(selected.id, releaseFilter);
    } catch (err) {
      setToast(err instanceof ApiError ? err.message : "Не удалось удалить релиз");
    }
  }

  function openBan() {
    setBanReason("");
    setBanDuration("7");
    setBanError(null);
    setBanOpen(true);
  }

  async function submitBan() {
    if (!selected) return;
    if (!banReason.trim()) {
      setBanError("Укажите причину бана");
      return;
    }
    setBanSaving(true);
    setBanError(null);
    try {
      const days = banDuration === "forever" ? null : Number(banDuration);
      const updated = await banUser(selected.id, banReason.trim(), days);
      setDetail(updated);
      setSelected({ ...selected, ban_reason: updated.ban_reason, banned_until: updated.banned_until });
      setBanOpen(false);
      setToast("Пользователь забанен");
    } catch (err) {
      setBanError(err instanceof ApiError ? err.message : "Не удалось забанить");
    } finally {
      setBanSaving(false);
    }
  }

  async function submitUnban() {
    if (!selected) return;
    try {
      const updated = await unbanUser(selected.id);
      setDetail(updated);
      setSelected({ ...selected, ban_reason: null, banned_until: null });
      setToast("Пользователь разбанен");
    } catch (err) {
      setToast(err instanceof ApiError ? err.message : "Не удалось разбанить");
    }
  }

  async function confirmDeleteUser() {
    if (!deleteUserTarget) return;
    try {
      await deletePlatformUser(deleteUserTarget.id);
      setToast("Пользователь удалён");
      setDeleteUserTarget(null);
      setSelected(null);
      if (page > 1 && users.length === 1) setPage(page - 1);
      else void load();
    } catch (err) {
      setToast(err instanceof ApiError ? err.message : "Не удалось удалить пользователя");
    }
  }

  return (
    <div>
      <h1 className={styles.title}>Пользователи</h1>
      <p className={styles.subtitle}>Все пользователи платформы: данные, баны, IP.</p>

      {error && <div className={styles.error}>{error}</div>}

      <div className={styles.toolbar}>
        <div className={styles.searchWrap}>
          <Search size={16} className={styles.searchIcon} />
          <input
            className={styles.searchInput}
            type="text"
            placeholder="Поиск по имени, фамилии, email…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <select
          className={styles.filterSelect}
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as PlatformUserStatus);
            setPage(1);
          }}
        >
          <option value="all">Все статусы</option>
          <option value="active">Активные</option>
          <option value="banned">Забаненные</option>
        </select>
      </div>

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th className={styles.idCol}>ID</th>
              <th>Имя</th>
              <th>Фамилия</th>
              <th>Email</th>
              <th>Дата рождения</th>
              <th>Релизов</th>
              <th>Статус</th>
              <th>IP</th>
              <th>Регистрация</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={9}>
                  <Skeleton height={140} radius={8} />
                </td>
              </tr>
            )}
            {!loading && users.length === 0 && (
              <tr>
                <td colSpan={9} className={styles.empty}>
                  Пользователи не найдены
                </td>
              </tr>
            )}
            {!loading &&
              users.map((user, i) => {
                const banned = isBanned(user);
                return (
                  <tr
                    key={user.id}
                    className={[
                      styles.row,
                      i % 2 === 1 ? styles.rowAlt : "",
                      banned ? styles.rowBanned : "",
                    ].join(" ")}
                    onClick={() => openUser(user)}
                  >
                    <td className={`${styles.idCol} ${styles.mono}`} title={user.id}>
                      {user.id.slice(0, 8)}
                    </td>
                    <td>{user.first_name ?? "—"}</td>
                    <td>{user.last_name ?? "—"}</td>
                    <td className={styles.cellEmail}>{user.email}</td>
                    <td>{formatDate(user.birth_date)}</td>
                    <td>{user.release_count}</td>
                    <td>
                      {banned ? (
                        <span className={styles.statusBanned} title={user.ban_reason ?? ""}>
                          <span className={styles.dot} /> Забанен
                        </span>
                      ) : (
                        <span className={styles.statusActive}>
                          <span className={styles.dot} /> Активен
                        </span>
                      )}
                    </td>
                    <td className={styles.mono}>{user.last_ip ?? "—"}</td>
                    <td>{formatDate(user.created_at)}</td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>

      <div className={styles.pagination}>
        <button type="button" className={styles.pageBtn} disabled={page <= 1} onClick={() => setPage(page - 1)}>
          ← Назад
        </button>
        <span className={styles.pageInfo}>
          Страница {page} из {totalPages} · всего {total}
        </span>
        <button type="button" className={styles.pageBtn} disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
          Вперёд →
        </button>
      </div>

      <AnimatePresence>
        <UserModal
          user={selected}
          detail={detail}
          detailLoading={detailLoading}
          tab={tab}
          setTab={setTab}
          releases={releases}
          releaseFilter={releaseFilter}
          onReleaseFilter={handleReleaseFilter}
          editingRelease={editingRelease}
          editForm={editForm}
          setEditForm={setEditForm}
          onStartEdit={startEdit}
          onSaveEdit={() => void saveEdit()}
          onReject={(release) => void rejectRelease(release)}
          onDeleteRelease={setDeleteTarget}
          viewingRelease={viewingRelease}
          setViewingRelease={setViewingRelease}
          releasesError={releasesError}
          onOpenBan={openBan}
          onUnban={() => void submitUnban()}
          onDeleteUser={setDeleteUserTarget}
          onClose={closeUserModal}
        />
      </AnimatePresence>

      <AnimatePresence>
        {banOpen && selected && (
          <motion.div
            className={styles.overlaySmall}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onMouseDown={() => setBanOpen(false)}
          >
            <motion.div
              className={styles.confirmModal}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              onMouseDown={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
            >
              <h3 className={styles.confirmTitle}>Забанить {selected.full_name ?? selected.email}</h3>
              <label className={styles.field}>
                <span className={styles.infoLabel}>Причина бана</span>
                <textarea
                  className={styles.textarea}
                  rows={3}
                  placeholder="Например: спам, нарушение правил…"
                  value={banReason}
                  onChange={(e) => setBanReason(e.target.value)}
                />
              </label>
              <label className={styles.field}>
                <span className={styles.infoLabel}>Длительность</span>
                <select
                  className={styles.input}
                  value={banDuration}
                  onChange={(e) => setBanDuration(e.target.value)}
                >
                  {BAN_DURATIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              {banError && <div className={styles.formError}>{banError}</div>}
              <div className={styles.confirmActions}>
                <button type="button" className={styles.cancelBtn} onClick={() => setBanOpen(false)}>
                  Отмена
                </button>
                <button type="button" className={styles.dangerBtn} disabled={banSaving} onClick={() => void submitBan()}>
                  {banSaving ? "Блокируем…" : "Забанить"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmModal
        open={deleteTarget !== null}
        title="Удалить релиз?"
        text={`Релиз «${deleteTarget?.title ?? ""}» будет удалён безвозвратно.`}
        confirmLabel="Удалить"
        onConfirm={() => void confirmDeleteRelease()}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmModal
        open={deleteUserTarget !== null}
        title="Удалить пользователя?"
        text={`Пользователь ${deleteUserTarget?.email ?? ""} и все его данные (релизы, тикеты, транзакции) будут удалены безвозвратно.`}
        confirmLabel="Удалить"
        onConfirm={() => void confirmDeleteUser()}
        onCancel={() => setDeleteUserTarget(null)}
      />

      {toast && <div className={styles.toast}>{toast}</div>}
    </div>
  );
}
