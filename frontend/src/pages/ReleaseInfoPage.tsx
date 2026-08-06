import { ArrowLeft, ArrowRight } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";

import {
  createRelease,
  getRelease,
  updateRelease,
  type CreateReleasePayload,
} from "../api/releases";
import { ApiError } from "../api/client";
import { fadeItem, staggerContainer } from "../lib/motion";
import {
  clearCreatingReleaseId,
  getCreatingReleaseId,
  setCreatingReleaseId,
} from "../lib/releaseFlow";
import { useAutosave } from "../lib/useAutosave";
import { Skeleton } from "../components/ui/Skeleton";
import formStyles from "../styles/form.module.css";
import styles from "./ReleaseInfoPage.module.css";

const GENRES = [
  "Pop", "Rock", "Hip-Hop", "R&B", "Electronic", "Dance", "House", "Techno",
  "Trance", "Drum & Bass", "Dubstep", "Trap", "Lo-fi", "Jazz", "Blues",
  "Classical", "Country", "Folk", "Metal", "Punk", "Reggae", "Soul",
  "Funk", "Disco", "Ambient", "Experimental", "Indie", "Alternative",
  "Acoustic", "Chillout", "Synthwave", "Vaporwave", "Post-Rock", "Math Rock",
];

const RELEASE_TYPES = [
  { value: "single", label: "Сингл" },
  { value: "ep", label: "EP" },
  { value: "album", label: "Альбом" },
];

const INSTRUMENTAL_RIGHTS = [
  { value: "own", label: "Написан самостоятельно" },
  { value: "purchased_exclusive", label: "Приобретен (Эксклюзив)" },
  { value: "purchased_rental", label: "Приобретен (Аренда)" },
];

type LinkKey = "vk" | "yandex_music" | "apple_music" | "youtube_music" | "spotify";

const ARTIST_LINKS: { key: LinkKey; label: string }[] = [
  { key: "vk", label: "VK Music" },
  { key: "yandex_music", label: "Yandex Music" },
  { key: "apple_music", label: "Apple Music" },
  { key: "youtube_music", label: "YouTube Music" },
  { key: "spotify", label: "Spotify" },
];

interface FormState {
  title: string;
  artist: string;
  release_type: string;
  genre: string;
  instrumental_rights: string;
  release_date: string;
  vk: string;
  yandex_music: string;
  apple_music: string;
  youtube_music: string;
  spotify: string;
}

const INITIAL_FORM: FormState = {
  title: "",
  artist: "",
  release_type: "",
  genre: "",
  instrumental_rights: "",
  release_date: "",
  vk: "",
  yandex_music: "",
  apple_music: "",
  youtube_music: "",
  spotify: "",
};

function toLocalDateInput(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function toPayload(form: FormState): CreateReleasePayload {
  return {
    title: form.title.trim(),
    artist: form.artist.trim(),
    release_type: form.release_type as CreateReleasePayload["release_type"],
    genre: form.genre,
    instrumental_rights: form
      .instrumental_rights as CreateReleasePayload["instrumental_rights"],
    release_date: form.release_date,
    vk_link: form.vk || undefined,
    yandex_music_link: form.yandex_music || undefined,
    apple_music_link: form.apple_music || undefined,
    youtube_music_link: form.youtube_music || undefined,
    spotify_link: form.spotify || undefined,
  };
}

export function ReleaseInfoPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const initialId: string | undefined = (
    location.state as { releaseId?: string } | null
  )?.releaseId ?? getCreatingReleaseId() ?? undefined;
  const [releaseId, setReleaseId] = useState<string | null>(initialId ?? null);
  const releaseIdRef = useRef(releaseId);
  useEffect(() => {
    releaseIdRef.current = releaseId;
  }, [releaseId]);
  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [shakeTick, setShakeTick] = useState(0);
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(initialId));

  const minDate = useMemo(() => {
    const date = new Date();
    date.setDate(date.getDate() + 7);
    return toLocalDateInput(date);
  }, []);

  // Вход на шаг 2: создаём черновик (если его нет) или загружаем существующий.
  useEffect(() => {
    let cancelled = false;

    if (!initialId) {
      createRelease({ title: "", genre: "" })
        .then((release) => {
          if (cancelled) return;
          setCreatingReleaseId(release.id);
          setReleaseId(release.id);
          setLoading(false);
        })
        .catch(() => {
          if (!cancelled) {
            setSubmitError("Не удалось создать черновик");
            setLoading(false);
          }
        });
      return () => {
        cancelled = true;
      };
    }

    getRelease(initialId)
      .then((release) => {
        if (cancelled) return;
        if (release.status !== "draft" && release.status !== "rejected") {
          clearCreatingReleaseId();
          return;
        }
        setForm({
          title: release.title,
          artist: release.artist,
          release_type: release.release_type,
          genre: release.genre,
          instrumental_rights: release.instrumental_rights,
          release_date: release.release_date ?? "",
          vk: release.vk_link ?? "",
          yandex_music: release.yandex_music_link ?? "",
          apple_music: release.apple_music_link ?? "",
          youtube_music: release.youtube_music_link ?? "",
          spotify: release.spotify_link ?? "",
        });
      })
      .catch(() => clearCreatingReleaseId())
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Автосохранение черновика при изменении полей (шаг 2).
  useAutosave(
    !loading && Boolean(releaseId),
    () => {
      const id = releaseIdRef.current;
      if (!id) return Promise.resolve();
      return updateRelease(id, toPayload(form));
    },
    [form],
  );

  function setField(key: keyof FormState, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function validate(): Partial<Record<keyof FormState, string>> {
    const next: Partial<Record<keyof FormState, string>> = {};
    if (!form.title.trim()) next.title = "Укажите название релиза";
    if (!form.artist.trim()) next.artist = "Укажите никнейм артиста";
    if (!form.release_type) next.release_type = "Выберите тип релиза";
    if (!form.genre) next.genre = "Выберите жанр";
    if (!form.instrumental_rights) next.instrumental_rights = "Выберите права на инструментал";
    if (!form.release_date) {
      next.release_date = "Укажите дату публикации";
    } else if (form.release_date < minDate) {
      next.release_date = `Дата не может быть раньше ${minDate}`;
    }
    return next;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitError(null);
    const nextErrors = validate();
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setShakeTick((tick) => tick + 1);
      return;
    }

    const payload = toPayload(form);
    const id = releaseIdRef.current;
    if (!id) return;

    setBusy(true);
    try {
      const release = await updateRelease(id, payload);
      setCreatingReleaseId(release.id);
      navigate("/app/release/create/step3", { state: { releaseId: release.id } });
    } catch (err) {
      setSubmitError(
        err instanceof ApiError ? err.message : "Не удалось сохранить информацию о релизе",
      );
    } finally {
      setBusy(false);
    }
  }

  function fieldProps(field: keyof FormState, keyName: keyof FormState) {
    const invalid = Boolean(errors[keyName]);
    return {
      key: `${field}-${shakeTick}`,
      className: [formStyles.input, invalid ? styles.inputError : ""]
        .filter(Boolean)
        .join(" "),
    };
  }

  return (
    <section className={styles.page}>
      <div className={styles.top}>
        <h1 className={styles.title}>Информация о релизе</h1>
        <Link to="/app/release/create/step1" className={styles.back}>
          <ArrowLeft size={16} />
          Назад
        </Link>
      </div>

      {loading ? (
        <div className={styles.loading}>
          <Skeleton width="45%" height={18} />
          <Skeleton width="30%" height={14} />
          <Skeleton height={44} />
          <Skeleton height={44} />
          <Skeleton height={44} />
        </div>
      ) : (
      <form className={styles.form} noValidate onSubmit={handleSubmit}>
        <motion.div
          className={styles.fields}
          variants={staggerContainer}
          initial="hidden"
          animate="show"
        >
          <motion.div variants={fadeItem}>
            <label className={formStyles.field}>
              <span className={formStyles.label}>
                Название релиза <span className={formStyles.required}>*</span>
              </span>
              <input
                type="text"
                maxLength={255}
                placeholder="Название"
                value={form.title}
                onChange={(event) => setField("title", event.target.value)}
                {...fieldProps("title", "title")}
              />
              {errors.title && <span className={styles.fieldError}>{errors.title}</span>}
            </label>
          </motion.div>

          <motion.div variants={fadeItem}>
            <label className={formStyles.field}>
              <span className={formStyles.label}>
                Никнейм <span className={formStyles.required}>*</span>
              </span>
              <input
                type="text"
                maxLength={255}
                placeholder="Артист 1, Артист 2"
                value={form.artist}
                onChange={(event) => setField("artist", event.target.value)}
                {...fieldProps("artist", "artist")}
              />
              <span className={formStyles.hint}>
                Можно указать несколько артистов через запятую
              </span>
              {errors.artist && <span className={styles.fieldError}>{errors.artist}</span>}
            </label>
          </motion.div>

          <motion.div variants={fadeItem}>
            <label className={formStyles.field}>
              <span className={formStyles.label}>
                Тип релиза <span className={formStyles.required}>*</span>
              </span>
              <select
                value={form.release_type}
                onChange={(event) => setField("release_type", event.target.value)}
                {...fieldProps("release_type", "release_type")}
              >
                <option value="" disabled>
                  Выберите тип
                </option>
                {RELEASE_TYPES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              {errors.release_type && (
                <span className={styles.fieldError}>{errors.release_type}</span>
              )}
            </label>
          </motion.div>

          <motion.div variants={fadeItem}>
            <label className={formStyles.field}>
              <span className={formStyles.label}>
                Жанр <span className={formStyles.required}>*</span>
              </span>
              <select
                value={form.genre}
                onChange={(event) => setField("genre", event.target.value)}
                {...fieldProps("genre", "genre")}
              >
                <option value="" disabled>
                  Выберите жанр
                </option>
                {GENRES.map((genre) => (
                  <option key={genre} value={genre}>
                    {genre}
                  </option>
                ))}
              </select>
              {errors.genre && <span className={styles.fieldError}>{errors.genre}</span>}
            </label>
          </motion.div>

          <motion.div variants={fadeItem}>
            <label className={formStyles.field}>
              <span className={formStyles.label}>
                Права на инструментал <span className={formStyles.required}>*</span>
              </span>
              <select
                value={form.instrumental_rights}
                onChange={(event) => setField("instrumental_rights", event.target.value)}
                {...fieldProps("instrumental_rights", "instrumental_rights")}
              >
                <option value="" disabled>
                  Выберите вариант
                </option>
                {INSTRUMENTAL_RIGHTS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              {errors.instrumental_rights && (
                <span className={styles.fieldError}>{errors.instrumental_rights}</span>
              )}
            </label>
          </motion.div>

          <motion.div variants={fadeItem}>
            <label className={formStyles.field}>
              <span className={formStyles.label}>
                Дата публикации <span className={formStyles.required}>*</span>
              </span>
              <input
                type="date"
                min={minDate}
                value={form.release_date}
                onChange={(event) => setField("release_date", event.target.value)}
                {...fieldProps("release_date", "release_date")}
              />
              <span className={formStyles.hint}>
                Рекомендуем закладывать неделю на модерацию
              </span>
              {errors.release_date && (
                <span className={styles.fieldError}>{errors.release_date}</span>
              )}
            </label>
          </motion.div>
        </motion.div>

        <div className={styles.notice}>
          <span className={styles.noticeIcon}>ℹ️</span>
          <span>
            Если у вас еще нет карточки артиста, то укажите ссылку на свою группу ВКонтакте
          </span>
        </div>

        <h2 className={styles.sectionTitle}>Ссылки на карточки артиста</h2>

        <motion.div
          className={styles.links}
          variants={staggerContainer}
          initial="hidden"
          animate="show"
        >
          {ARTIST_LINKS.map((link) => (
            <motion.div key={link.key} variants={fadeItem}>
              <label className={formStyles.field}>
                <span className={formStyles.label}>{link.label}</span>
                <input
                  type="url"
                  maxLength={500}
                  placeholder="https://"
                  value={form[link.key]}
                  onChange={(event) => setField(link.key, event.target.value)}
                  className={formStyles.input}
                />
              </label>
            </motion.div>
          ))}
        </motion.div>

        {submitError && <div className={formStyles.error}>{submitError}</div>}

        <div className={styles.nav}>
          <button type="submit" className={styles.next} disabled={busy}>
            {busy ? "Сохраняем…" : "Далее"}
            <ArrowRight size={18} />
          </button>
        </div>
      </form>
      )}
    </section>
  );
}