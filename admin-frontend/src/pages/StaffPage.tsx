import { AnimatePresence, motion } from "framer-motion";
import { Pencil, Plus, Shield, Trash2, UserX } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import {
  createStaff,
  deleteStaff,
  listPermissions,
  listStaff,
  updateStaff,
  type Permission,
  type StaffUser,
} from "../api/admin";
import { ApiError } from "../api/client";
import { Skeleton } from "../components/Skeleton";
import styles from "./StaffPage.module.css";

interface ModalState {
  mode: "create" | "edit";
  user: StaffUser | null;
}

interface FormState {
  email: string;
  first_name: string;
  last_name: string;
  middle_name: string;
  birth_date: string;
  position: string;
  permissions: string[];
}

const EMPTY_FORM: FormState = {
  email: "",
  first_name: "",
  last_name: "",
  middle_name: "",
  birth_date: "",
  position: "",
  permissions: [],
};

function formatDate(value: string): string {
  const d = new Date(value);
  return `${d.toLocaleDateString("ru-RU")}`;
}

function permissionTitle(code: string): string {
  const map: Record<string, string> = {
    manage_users: "Управление пользователями (бан, удаление)",
    moderate_releases: "Модерация релизов",
    manage_finance: "Управление финансами (начисления)",
    handle_support: "Обработка тикетов поддержки",
    manage_staff: "Управление персоналом",
    view_analytics: "Просмотр аналитики",
    manage_global_settings: "Управление глобальными настройками",
    view_all_users: "Просмотр всех пользователей (с IP)",
  };
  return map[code] ?? code;
}

function PermissionBadge({ code }: { code: string }) {
  return (
    <span className={styles.badge} title={permissionTitle(code)}>
      {code}
    </span>
  );
}

interface ToggleProps {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
}

function Toggle({ checked, onChange, label }: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`${styles.toggle} ${checked ? styles.toggleOn : ""}`}
      onClick={() => onChange(!checked)}
    >
      <span className={styles.toggleKnob} />
    </button>
  );
}

export function StaffPage() {
  const [staff, setStaff] = useState<StaffUser[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [modal, setModal] = useState<ModalState | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [createdPassword, setCreatedPassword] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const [rows, perms] = await Promise.all([listStaff(), listPermissions()]);
      setStaff(rows);
      setPermissions(perms);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось загрузить персонал");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  function openCreate() {
    setForm({ ...EMPTY_FORM });
    setFormError(null);
    setCreatedPassword(null);
    setModal({ mode: "create", user: null });
  }

  function openEdit(user: StaffUser) {
    setForm({
      email: user.email,
      first_name: user.first_name ?? "",
      last_name: user.last_name ?? "",
      middle_name: user.middle_name ?? "",
      birth_date: user.birth_date ? user.birth_date.slice(0, 10) : "",
      position: user.position ?? "",
      permissions: user.permissions.map((perm) => perm.code),
    });
    setFormError(null);
    setCreatedPassword(null);
    setModal({ mode: "edit", user });
  }

  function togglePermission(code: string) {
    setForm((prev) => ({
      ...prev,
      permissions: prev.permissions.includes(code)
        ? prev.permissions.filter((item) => item !== code)
        : [...prev.permissions, code],
    }));
  }

  function closeModal() {
    setModal(null);
    setCreatedPassword(null);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!modal) return;
    setFormError(null);
    setSaving(true);

    const payload = {
      first_name: form.first_name.trim(),
      last_name: form.last_name.trim(),
      middle_name: form.middle_name.trim() || null,
      birth_date: form.birth_date || null,
      position: form.position.trim() || null,
      permissions: form.permissions,
    };

    try {
      if (modal.mode === "create") {
        if (!form.email.trim()) {
          setFormError("Укажите email сотрудника");
          setSaving(false);
          return;
        }
        const result = await createStaff({
          ...payload,
          email: form.email.trim(),
        });
        setCreatedPassword(result.temporary_password);
        await load();
      } else {
        const updated = await updateStaff(modal.user!.id, payload);
        setStaff((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
        closeModal();
        setToast("Сотрудник обновлён");
      }
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Не удалось сохранить");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeactivate(user: StaffUser) {
    if (!window.confirm(`Деактивировать сотрудника ${user.full_name ?? user.email}?`)) {
      return;
    }
    setError(null);
    try {
      const updated = await deleteStaff(user.id);
      setStaff((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      closeModal();
      setToast("Сотрудник деактивирован");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось деактивировать");
    }
  }

  async function handleReactivate(user: StaffUser) {
    setError(null);
    try {
      const updated = await updateStaff(user.id, { is_active: true });
      setStaff((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setToast("Сотрудник активирован");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось активировать");
    }
  }

  if (loading) {
    return (
      <div>
        <h1 className={styles.title}>Персонал</h1>
        <p className={styles.subtitle}>Сотрудники и их блоки доступа.</p>
        <Skeleton height={240} />
      </div>
    );
  }

  return (
    <div>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Персонал</h1>
          <p className={styles.subtitle}>Сотрудники и их блоки доступа.</p>
        </div>
        <button type="button" className={styles.addButton} onClick={openCreate}>
          <Plus size={16} />
          Добавить сотрудника
        </button>
      </div>

      {error && <div className={styles.error}>{error}</div>}

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Имя</th>
              <th>Email</th>
              <th>Должность</th>
              <th>Разрешения</th>
              <th>Дата создания</th>
              <th className={styles.actionsCol}></th>
            </tr>
          </thead>
          <tbody>
            {staff.length === 0 && (
              <tr>
                <td colSpan={6} className={styles.empty}>
                  Пока нет сотрудников
                </td>
              </tr>
            )}
            {staff.map((user) => (
              <tr key={user.id} className={!user.is_active ? styles.rowInactive : ""}>
                <td>
                  <div className={styles.cellName}>
                    {user.is_superadmin && <Shield size={14} className={styles.shield} />}
                    {user.full_name ?? user.email}
                  </div>
                  {user.is_superadmin && (
                    <div className={styles.superLabel}>Суперадминистратор</div>
                  )}
                </td>
                <td className={styles.cellEmail}>{user.email}</td>
                <td>
                  {user.position ? (
                    <span className={styles.position}>{user.position}</span>
                  ) : (
                    <span className={styles.muted}>—</span>
                  )}
                </td>
                <td>
                  <div className={styles.badges}>
                    {user.permissions.length === 0 && (
                      <span className={styles.muted}>нет блоков</span>
                    )}
                    {user.permissions.map((perm) => (
                      <PermissionBadge key={perm.code} code={perm.code} />
                    ))}
                  </div>
                </td>
                <td className={styles.cellDate}>{formatDate(user.created_at)}</td>
                <td className={styles.actionsCol}>
                  <div className={styles.rowActions}>
                    {!user.is_superadmin && (
                      <button
                        type="button"
                        className={styles.iconBtn}
                        title="Редактировать"
                        onClick={() => openEdit(user)}
                      >
                        <Pencil size={15} />
                      </button>
                    )}
                    {!user.is_superadmin &&
                      (user.is_active ? (
                        <button
                          type="button"
                          className={`${styles.iconBtn} ${styles.iconBtnDanger}`}
                          title="Деактивировать"
                          onClick={() => handleDeactivate(user)}
                        >
                          <UserX size={15} />
                        </button>
                      ) : (
                        <button
                          type="button"
                          className={styles.iconBtn}
                          title="Активировать"
                          onClick={() => handleReactivate(user)}
                        >
                          <Trash2 size={15} className={styles.reactivateIcon} />
                        </button>
                      ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <AnimatePresence>
        {modal && (
          <motion.div
            className={styles.overlay}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onMouseDown={closeModal}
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
              {createdPassword ? (
                <div className={styles.inviteDone}>
                  <div className={styles.inviteIcon}>✓</div>
                  <h3 className={styles.inviteTitle}>Аккаунт создан</h3>
                  <p className={styles.inviteText}>
                    На email отправлено приглашение. Временный пароль для первого входа:
                  </p>
                  <div className={styles.invitePassword}>
                    {createdPassword}
                    <button
                      type="button"
                      className={styles.copyBtn}
                      onClick={() => {
                        void navigator.clipboard.writeText(createdPassword);
                        setToast("Пароль скопирован");
                      }}
                    >
                      Копировать
                    </button>
                  </div>
                  <button type="button" className={styles.submitBtn} onClick={closeModal}>
                    Готово
                  </button>
                </div>
              ) : (
                <>
                  <div className={styles.modalHeader}>
                    <h2 className={styles.modalTitle}>
                      {modal.mode === "create" ? "Добавить сотрудника" : "Редактировать сотрудника"}
                    </h2>
                    <button
                      type="button"
                      className={styles.closeBtn}
                      onClick={closeModal}
                      aria-label="Закрыть"
                    >
                      ×
                    </button>
                  </div>

                  <form className={styles.form} onSubmit={handleSubmit}>
                    {modal.mode === "create" && (
                      <label className={styles.field}>
                        <span className={styles.label}>Email</span>
                        <input
                          className={styles.input}
                          type="email"
                          placeholder="support@domain.ru"
                          value={form.email}
                          onChange={(event) =>
                            setForm((prev) => ({ ...prev, email: event.target.value }))
                          }
                          required
                        />
                      </label>
                    )}

                    <div className={styles.formRow}>
                      <label className={styles.field}>
                        <span className={styles.label}>Имя</span>
                        <input
                          className={styles.input}
                          type="text"
                          placeholder="Иван"
                          value={form.first_name}
                          onChange={(event) =>
                            setForm((prev) => ({ ...prev, first_name: event.target.value }))
                          }
                          required
                        />
                      </label>
                      <label className={styles.field}>
                        <span className={styles.label}>Фамилия</span>
                        <input
                          className={styles.input}
                          type="text"
                          placeholder="Петров"
                          value={form.last_name}
                          onChange={(event) =>
                            setForm((prev) => ({ ...prev, last_name: event.target.value }))
                          }
                          required
                        />
                      </label>
                    </div>

                    <div className={styles.formRow}>
                      <label className={styles.field}>
                        <span className={styles.label}>Отчество</span>
                        <input
                          className={styles.input}
                          type="text"
                          placeholder="Сергеевич"
                          value={form.middle_name}
                          onChange={(event) =>
                            setForm((prev) => ({ ...prev, middle_name: event.target.value }))
                          }
                        />
                      </label>
                      <label className={styles.field}>
                        <span className={styles.label}>Дата рождения</span>
                        <input
                          className={styles.input}
                          type="date"
                          value={form.birth_date}
                          onChange={(event) =>
                            setForm((prev) => ({ ...prev, birth_date: event.target.value }))
                          }
                        />
                      </label>
                    </div>

                    <label className={styles.field}>
                      <span className={styles.label}>Должность</span>
                      <input
                        className={styles.input}
                        type="text"
                        placeholder="Редактор поддержки"
                        value={form.position}
                        onChange={(event) =>
                          setForm((prev) => ({ ...prev, position: event.target.value }))
                        }
                      />
                    </label>

                    <div className={styles.permsBlock}>
                      <span className={styles.label}>Блоки доступа</span>
                      <div className={styles.permsList}>
                        {permissions.map((perm) => (
                          <div key={perm.code} className={styles.permRow}>
                            <Toggle
                              checked={form.permissions.includes(perm.code)}
                              onChange={() => togglePermission(perm.code)}
                              label={perm.description ?? perm.code}
                            />
                            <div className={styles.permInfo}>
                              <span className={styles.permCode}>{perm.code}</span>
                              <span className={styles.permDesc}>{perm.description}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {formError && <div className={styles.formError}>{formError}</div>}

                    <div className={styles.modalFooter}>
                      {modal.mode === "edit" && (
                        <button
                          type="button"
                          className={styles.deleteBtn}
                          onClick={() => handleDeactivate(modal.user!)}
                        >
                          <UserX size={15} />
                          Удалить (деактивировать)
                        </button>
                      )}
                      <button
                        type="submit"
                        className={styles.submitBtn}
                        disabled={saving}
                      >
                        {saving
                          ? "Сохранение…"
                          : modal.mode === "create"
                            ? "Создать аккаунт"
                            : "Сохранить"}
                      </button>
                    </div>
                  </form>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {toast && <div className={styles.toast}>{toast}</div>}
    </div>
  );
}
