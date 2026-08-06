import { useCallback, useEffect, useState, type FormEvent } from "react";
import ReactMarkdown from "react-markdown";

import { Settings, Save } from "lucide-react";

import {
  getAdminSettings,
  updateAdminSetting,
  type GlobalSetting,
} from "../api/admin";
import { ApiError } from "../api/client";
import { Skeleton } from "../components/Skeleton";
import styles from "./SettingsPage.module.css";

type SectionId = "prices" | "limits" | "misc" | "terms";

const SECTIONS: {
  id: SectionId;
  title: string;
  hint: string;
  keys: string[];
}[] = [
  {
    id: "prices",
    title: "Цены",
    hint: "В рублях",
    keys: ["price_per_release", "price_unlimited_subscription", "price_express_moderation"],
  },
  {
    id: "limits",
    title: "Настройки загрузки",
    hint: "Укажите максимальный размер в мегабайтах",
    keys: ["cover_max_size_mb", "max_releases_per_day"],
  },
  {
    id: "misc",
    title: "Дополнительно",
    hint: "Данные платформы",
    keys: ["platform_name", "support_email"],
  },
  {
    id: "terms",
    title: "Условия загрузки релиза",
    hint: "Используйте Markdown для форматирования текста",
    keys: ["release_terms_text", "license_link"],
  },
];

const KEY_HINTS: Record<string, string> = {
  price_per_release: "Цена за один релиз",
  price_unlimited_subscription: "Подписка «Неограниченно», в год",
  price_express_moderation: "Ускоренная модерация (доп. услуга)",
  cover_max_size_mb: "Максимальный размер обложки (МБ)",
  max_releases_per_day: "Максимум релизов в день на пользователя",
  platform_name: "Название платформы (в футере)",
  support_email: "Контактный email поддержки",
  release_terms_text: "Текст условий",
  license_link: "Ссылка на лицензионное соглашение",
};

const KEY_CAPTIONS: Record<string, string> = {
  cover_max_size_mb: "Укажите максимальный размер в мегабайтах",
};

const LICENSE_PLACEHOLDER = "https://domain.ru/license";

const TEXTAREA_KEYS = new Set(["release_terms_text"]);

const NUMERIC_KEYS = new Set([
  "price_per_release",
  "price_unlimited_subscription",
  "price_express_moderation",
  "cover_max_size_mb",
  "max_releases_per_day",
]);

function formatUpdatedAt(value: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  return `${d.toLocaleDateString("ru-RU")} ${d.toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
  })}`;
}

export function SettingsPage() {
  const [settings, setSettings] = useState<Record<string, GlobalSetting>>({});
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [updatedAt, setUpdatedAt] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingKey, setSavingKey] = useState<SectionId | null>(null);
  const [savedKey, setSavedKey] = useState<SectionId | null>(null);
  const [sectionError, setSectionError] = useState<Record<SectionId, string | null>>({
    prices: null,
    limits: null,
    misc: null,
    terms: null,
  });
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const rows = await getAdminSettings();
      const byKey: Record<string, GlobalSetting> = {};
      for (const row of rows) byKey[row.key] = row;
      setSettings(byKey);
      setDrafts(Object.fromEntries(rows.map((row) => [row.key, String(row.value ?? "")])));
      setUpdatedAt(
        Object.fromEntries(rows.map((row) => [row.key, formatUpdatedAt(row.updated_at)])),
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось загрузить настройки");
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

  useEffect(() => {
    if (!savedKey) return;
    const timer = setTimeout(() => setSavedKey(null), 2200);
    return () => clearTimeout(timer);
  }, [savedKey]);

  const isDirty = (section: (typeof SECTIONS)[number]) =>
    section.keys.some(
      (key) => settings[key] && drafts[key] !== String(settings[key]?.value ?? ""),
    );

  function setDraft(key: string, value: string) {
    setDrafts((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSave(section: (typeof SECTIONS)[number]) {
    setSectionError((prev) => ({ ...prev, [section.id]: null }));
    setSavingKey(section.id);

    const payloads: { key: string; value: unknown }[] = [];
    for (const key of section.keys) {
      const raw = (drafts[key] ?? "").trim();
      if (NUMERIC_KEYS.has(key)) {
        const numeric = Number(raw);
        if (!Number.isFinite(numeric) || numeric < 0) {
          setSectionError((prev) => ({
            ...prev,
            [section.id]: `${KEY_HINTS[key]}: введите неотрицательное число`,
          }));
          setSavingKey(null);
          return;
        }
        payloads.push({ key, value: numeric });
      } else {
        if (key === "license_link" && raw && !/^https?:\/\//i.test(raw)) {
          setSectionError((prev) => ({
            ...prev,
            [section.id]: "Ссылка должна начинаться с https:// или http://",
          }));
          setSavingKey(null);
          return;
        }
        if (!raw) {
          setSectionError((prev) => ({
            ...prev,
            [section.id]: `${KEY_HINTS[key]}: поле не может быть пустым`,
          }));
          setSavingKey(null);
          return;
        }
        payloads.push({ key, value: raw });
      }
    }

    try {
      for (const payload of payloads) {
        await updateAdminSetting(payload.key, payload.value);
      }
      await load();
      setSavedKey(section.id);
      setToast("Настройки сохранены");
    } catch (err) {
      setSectionError((prev) => ({
        ...prev,
        [section.id]: err instanceof ApiError ? err.message : "Не удалось сохранить",
      }));
    } finally {
      setSavingKey(null);
    }
  }

  if (loading) {
    return (
      <div>
        <h1 className={styles.title}>Глобальные настройки</h1>
        <p className={styles.subtitle}>Управление ценами и лимитами платформы.</p>
        <div className={styles.skeletonGrid}>
          <Skeleton height={220} />
          <Skeleton height={220} />
          <Skeleton height={180} />
        </div>
      </div>
    );
  }

  return (
    <div>
      <h1 className={styles.title}>Глобальные настройки</h1>
      <p className={styles.subtitle}>Управление ценами и лимитами платформы.</p>

      {error && <div className={styles.error}>{error}</div>}

      <div className={styles.grid}>
        {SECTIONS.map((section) => {
          const dirty = isDirty(section);
          return (
            <section key={section.id} className={styles.card}>
              <div className={styles.cardHeader}>
                <h2 className={styles.cardTitle}>{section.title}</h2>
                <span className={styles.cardHint}>{section.hint}</span>
              </div>

              <form
                className={styles.form}
                onSubmit={(event: FormEvent) => {
                  event.preventDefault();
                  void handleSave(section);
                }}
              >
                {section.keys.map((key) => (
                  <label key={key} className={styles.field}>
                    <span className={styles.label}>{KEY_HINTS[key] ?? key}</span>
                    {TEXTAREA_KEYS.has(key) ? (
                      <>
                        <textarea
                          className={`${styles.textarea} ${styles.mdTextarea}`}
                          value={drafts[key] ?? ""}
                          onChange={(event) => setDraft(key, event.target.value)}
                          placeholder={KEY_HINTS[key] ?? key}
                          rows={10}
                        />
                        <span className={styles.fieldCaption}>
                          Используйте Markdown для форматирования текста: **жирный**,
                          *курсив*, списки, [ссылки](https://example.com)
                        </span>
                      </>
                    ) : (
                      <input
                        type={NUMERIC_KEYS.has(key) ? "number" : "text"}
                        min={NUMERIC_KEYS.has(key) ? 0 : undefined}
                        step={NUMERIC_KEYS.has(key) ? 1 : undefined}
                        className={styles.input}
                        value={drafts[key] ?? ""}
                        onChange={(event) => setDraft(key, event.target.value)}
                        placeholder={key === "license_link" ? LICENSE_PLACEHOLDER : KEY_HINTS[key] ?? key}
                      />
                    )}
                    {KEY_CAPTIONS[key] && (
                      <span className={styles.fieldCaption}>{KEY_CAPTIONS[key]}</span>
                    )}
                  </label>
                ))}

                {section.id === "terms" && (
                  <div className={styles.preview}>
                    <span className={styles.previewTitle}>Превью</span>
                    <div className={styles.previewBody}>
                      <ReactMarkdown>{drafts.release_terms_text ?? ""}</ReactMarkdown>
                    </div>
                  </div>
                )}

                {sectionError[section.id] && (
                  <div className={styles.formError}>{sectionError[section.id]}</div>
                )}

                <div className={styles.cardFooter}>
                  <button
                    type="submit"
                    className={[
                      styles.saveButton,
                      savingKey === section.id ? styles.saving : "",
                      savedKey === section.id ? styles.saved : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    disabled={!dirty || savingKey === section.id}
                  >
                    <Save size={16} />
                    {savingKey === section.id
                      ? "Сохранение…"
                      : savedKey === section.id
                        ? "Сохранено ✓"
                        : "Сохранить"}
                  </button>
                  <span className={styles.updated}>Обновлено: {updatedAt[section.keys[0]] ?? "—"}</span>
                </div>
              </form>
            </section>
          );
        })}
      </div>

      {toast && (
        <div className={styles.toast}>
          <Settings size={18} />
          {toast}
        </div>
      )}
    </div>
  );
}
