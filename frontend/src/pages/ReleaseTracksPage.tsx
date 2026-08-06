import { ArrowLeft, ArrowRight, Plus, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";

import {
  getRelease,
  getReleaseTracks,
  saveReleaseTracks,
  MAX_TRACKS_BY_TYPE,
  type ReleaseType,
  type Track,
  type TrackPayload,
} from "../api/releases";
import { ApiError } from "../api/client";
import { fadeItem, staggerContainer } from "../lib/motion";
import { getCreatingReleaseId } from "../lib/releaseFlow";
import { useAutosave } from "../lib/useAutosave";
import { Skeleton } from "../components/ui/Skeleton";
import formStyles from "../styles/form.module.css";
import styles from "./ReleaseTracksPage.module.css";

type ExplicitValue = "" | "yes" | "no";

interface TrackDraft {
  title: string;
  artist: string;
  author: string;
  composer: string;
  tiktok_hint: string;
  explicit: ExplicitValue;
  lyrics: string;
}

interface TrackErrors {
  title?: string;
  artist?: string;
  author?: string;
  composer?: string;
  explicit?: string;
}

const EMPTY_TRACK: TrackDraft = {
  title: "",
  artist: "",
  author: "",
  composer: "",
  tiktok_hint: "",
  explicit: "",
  lyrics: "",
};

function toDraft(track: Track): TrackDraft {
  return {
    title: track.title,
    artist: track.artist,
    author: track.author,
    composer: track.composer,
    tiktok_hint: track.tiktok_hint ?? "",
    explicit: track.explicit ? "yes" : "no",
    lyrics: track.lyrics ?? "",
  };
}

function toPayload(tracks: TrackDraft[]): TrackPayload[] {
  return tracks.map((track) => ({
    title: track.title.trim(),
    artist: track.artist.trim(),
    author: track.author.trim(),
    composer: track.composer.trim(),
    tiktok_hint: track.tiktok_hint.trim() || undefined,
    explicit: track.explicit === "yes",
    lyrics: track.lyrics.trim() || undefined,
  }));
}

export function ReleaseTracksPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const releaseId: string | undefined =
    (location.state as { releaseId?: string } | null)?.releaseId ??
    getCreatingReleaseId() ??
    undefined;

  const [releaseType, setReleaseType] = useState<ReleaseType>("album");
  const [mainArtist, setMainArtist] = useState("");
  const [tracks, setTracks] = useState<TrackDraft[]>([]);
  const [errors, setErrors] = useState<Record<number, TrackErrors>>({});
  const [shakeTick, setShakeTick] = useState(0);
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Автосохранение треков (шаг 3): сохраняем только когда все названия заполнены,
  // иначе ждём валидации на кнопке «Далее».
  useAutosave(
    Boolean(releaseId) &&
      !loading &&
      tracks.length > 0 &&
      tracks.every((track) => Boolean(track.title.trim())),
    () => (releaseId ? saveReleaseTracks(releaseId, toPayload(tracks)) : Promise.resolve()),
    [tracks, releaseId],
  );

  useEffect(() => {
    if (!releaseId) {
      navigate("/app/release/create/step1", { replace: true });
      return;
    }
    const id = releaseId;
    let cancelled = false;
    async function load() {
      try {
        const [release, existingTracks] = await Promise.all([
          getRelease(id),
          getReleaseTracks(id),
        ]);
        if (cancelled) return;
        setReleaseType(release.release_type as ReleaseType);
        setMainArtist(release.artist);
        if (existingTracks.length > 0) {
          setTracks(existingTracks.map(toDraft));
        } else {
          setTracks([{ ...EMPTY_TRACK, artist: release.artist }]);
        }
      } catch (err) {
        if (!cancelled) {
          setSubmitError(
            err instanceof ApiError ? err.message : "Не удалось загрузить треки",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [releaseId, navigate]);

  const maxTracks = useMemo(
    () => MAX_TRACKS_BY_TYPE[releaseType] ?? 20,
    [releaseType],
  );

  function setTrackField(index: number, key: keyof TrackDraft, value: string) {
    setTracks((prev) => prev.map((track, i) => (i === index ? { ...track, [key]: value } : track)));
    setErrors((prev) => {
      const trackErrors = prev[index];
      if (
        !trackErrors ||
        (key !== "title" &&
          key !== "artist" &&
          key !== "author" &&
          key !== "composer" &&
          key !== "explicit")
      ) {
        return prev;
      }
      const next = { ...prev };
      const nextTrackErrors = { ...trackErrors };
      delete nextTrackErrors[key];
      next[index] = nextTrackErrors;
      return next;
    });
  }

  function addTrack() {
    setTracks((prev) => {
      if (prev.length >= maxTracks) return prev;
      return [...prev, { ...EMPTY_TRACK, artist: mainArtist }];
    });
  }

  function removeTrack(index: number) {
    setTracks((prev) => prev.filter((_, i) => i !== index));
    setErrors((prev) => {
      const next: Record<number, TrackErrors> = {};
      for (const [key, value] of Object.entries(prev)) {
        const parsed = Number(key);
        if (parsed < index) next[parsed] = value;
        else if (parsed > index) next[parsed - 1] = value;
      }
      return next;
    });
  }

  function validate(): Record<number, TrackErrors> {
    const next: Record<number, TrackErrors> = {};
    if (tracks.length === 0) {
      next[0] = { title: "Добавьте хотя бы один трек" };
      return next;
    }
    tracks.forEach((track, index) => {
      const trackErrors: TrackErrors = {};
      if (!track.title.trim()) trackErrors.title = "Укажите название трека";
      if (!track.artist.trim()) trackErrors.artist = "Укажите никнейм";
      if (!track.author.trim()) trackErrors.author = "Укажите ФИО автора";
      if (!track.composer.trim()) trackErrors.composer = "Укажите ФИО композитора";
      if (!track.explicit) trackErrors.explicit = "Выберите вариант";
      if (Object.keys(trackErrors).length > 0) next[index] = trackErrors;
    });
    return next;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!releaseId) return;
    setSubmitError(null);
    const nextErrors = validate();
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setShakeTick((tick) => tick + 1);
      return;
    }

    const payload = toPayload(tracks);

    setBusy(true);
    try {
      await saveReleaseTracks(releaseId, payload);
      navigate("/app/release/create/step4", { state: { releaseId } });
    } catch (err) {
      setSubmitError(
        err instanceof ApiError ? err.message : "Не удалось сохранить треки",
      );
    } finally {
      setBusy(false);
    }
  }

  const inputClass = (index: number, key: keyof TrackErrors) =>
    [formStyles.input, errors[index]?.[key] ? styles.inputError : ""]
      .filter(Boolean)
      .join(" ");
  const fieldKey = (index: number, key: string) => `${index}-${key}-${shakeTick}`;

  return (
    <section className={styles.page}>
      <div className={styles.top}>
        <div>
          <h1 className={styles.title}>Треки релиза</h1>
          <p className={styles.counter}>
            {tracks.length} / {maxTracks}
          </p>
        </div>
        <Link
          to="/app/release/create/step2"
          state={{ releaseId }}
          className={styles.back}
        >
          <ArrowLeft size={16} />
          Назад
        </Link>
      </div>

      {submitError && <div className={formStyles.error}>{submitError}</div>}

      {loading ? (
        <div className={styles.loading}>
          {[0, 1, 2].map((i) => (
            <div key={i} className={styles.loadingCard}>
              <Skeleton width="30%" height={16} />
              <Skeleton height={44} />
              <Skeleton height={44} />
            </div>
          ))}
        </div>
      ) : (
        <form className={styles.form} noValidate onSubmit={handleSubmit}>
          <motion.div
            className={styles.tracks}
            variants={staggerContainer}
            initial="hidden"
            animate="show"
          >
            {tracks.map((track, index) => (
              <motion.div key={index} variants={fadeItem}>
                <div className={styles.card}>
                  <div className={styles.cardHeader}>
                    <span className={styles.trackIndex}>
                      <span className={styles.indexBadge}>{index + 1}</span>
                      Трек {index + 1}
                    </span>
                  </div>

                  <label className={formStyles.field}>
                    <span className={formStyles.label}>
                      Название трека <span className={formStyles.required}>*</span>
                    </span>
                    <input
                      key={fieldKey(index, "title")}
                      type="text"
                      maxLength={255}
                      placeholder="Название трека"
                      value={track.title}
                      onChange={(event) => setTrackField(index, "title", event.target.value)}
                      className={inputClass(index, "title")}
                    />
                    {errors[index]?.title && (
                      <span className={styles.fieldError}>{errors[index].title}</span>
                    )}
                  </label>

                  <div className={styles.grid}>
                    <label className={formStyles.field}>
                      <span className={formStyles.label}>
                        Никнейм <span className={formStyles.required}>*</span>
                      </span>
                      <input
                        key={fieldKey(index, "artist")}
                        type="text"
                        maxLength={255}
                        placeholder="Никнейм артиста"
                        value={track.artist}
                        onChange={(event) => setTrackField(index, "artist", event.target.value)}
                        className={inputClass(index, "artist")}
                      />
                      {errors[index]?.artist && (
                        <span className={styles.fieldError}>{errors[index].artist}</span>
                      )}
                    </label>

                    <label className={formStyles.field}>
                      <span className={formStyles.label}>
                        Автор <span className={formStyles.required}>*</span>
                      </span>
                      <input
                        key={fieldKey(index, "author")}
                        type="text"
                        maxLength={255}
                        placeholder="ФИО автора"
                        value={track.author}
                        onChange={(event) => setTrackField(index, "author", event.target.value)}
                        className={inputClass(index, "author")}
                      />
                      {errors[index]?.author && (
                        <span className={styles.fieldError}>{errors[index].author}</span>
                      )}
                    </label>

                    <label className={formStyles.field}>
                      <span className={formStyles.label}>
                        Композитор <span className={formStyles.required}>*</span>
                      </span>
                      <input
                        key={fieldKey(index, "composer")}
                        type="text"
                        maxLength={255}
                        placeholder="ФИО композитора"
                        value={track.composer}
                        onChange={(event) => setTrackField(index, "composer", event.target.value)}
                        className={inputClass(index, "composer")}
                      />
                      {errors[index]?.composer && (
                        <span className={styles.fieldError}>{errors[index].composer}</span>
                      )}
                    </label>

                    <label className={formStyles.field}>
                      <span className={formStyles.label}>Отрывок для TikTok</span>
                      <input
                        type="text"
                        maxLength={50}
                        placeholder="00:00 - 01:00"
                        value={track.tiktok_hint}
                        onChange={(event) =>
                          setTrackField(index, "tiktok_hint", event.target.value)
                        }
                        className={formStyles.input}
                      />
                    </label>
                  </div>

                  <div className={styles.explicitRow}>
                    <span className={formStyles.label}>
                      Нецензурная лексика <span className={formStyles.required}>*</span>
                    </span>
                    <select
                      key={fieldKey(index, "explicit")}
                      className={inputClass(index, "explicit")}
                      value={track.explicit}
                      onChange={(event) =>
                        setTrackField(index, "explicit", event.target.value)
                      }
                    >
                      <option value="" disabled>
                        Выберите
                      </option>
                      <option value="yes">Да</option>
                      <option value="no">Нет</option>
                    </select>
                    {errors[index]?.explicit && (
                      <span className={styles.fieldError}>{errors[index].explicit}</span>
                    )}
                  </div>

                  <div className={styles.lyricsRow}>
                    <span className={formStyles.label}>Текст трека</span>
                    <textarea
                      className={styles.textarea}
                      rows={5}
                      placeholder="Текст трека"
                      value={track.lyrics}
                      onChange={(event) => setTrackField(index, "lyrics", event.target.value)}
                    />
                    <span className={formStyles.hint}>
                      Если текст отсутствует, напишите – Текста нет
                    </span>
                  </div>

                  <button
                    type="button"
                    className={styles.delete}
                    onClick={() => removeTrack(index)}
                  >
                    <Trash2 size={15} />
                    Удалить
                  </button>
                </div>
              </motion.div>
            ))}
          </motion.div>

          <button
            type="button"
            className={styles.addTrack}
            onClick={addTrack}
            disabled={tracks.length >= maxTracks}
          >
            <Plus size={18} />
            Добавить трек
          </button>

          <div className={styles.nav}>
            <button type="submit" className={styles.next} disabled={busy || loading}>
              {busy ? "Сохраняем…" : "Далее"}
              <ArrowRight size={18} />
            </button>
          </div>
        </form>
      )}
    </section>
  );
}