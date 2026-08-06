import { Send, ArrowLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";

import {
  getRelease,
  getReleaseTracks,
  type Release,
  type Track,
} from "../api/releases";
import { fadeItem, staggerContainer } from "../lib/motion";
import { getCreatingReleaseId } from "../lib/releaseFlow";
import { Skeleton } from "../components/ui/Skeleton";
import formStyles from "../styles/form.module.css";
import styles from "./ReleaseSubmitPage.module.css";

const RELEASE_TYPE_LABELS: Record<string, string> = {
  single: "Сингл",
  ep: "EP",
  album: "Альбом",
};

const INSTRUMENTAL_RIGHTS_LABELS: Record<string, string> = {
  own: "Написан самостоятельно",
  purchased_exclusive: "Приобретен (Эксклюзив)",
  purchased_rental: "Приобретен (Аренда)",
};

const LINKS: { key: keyof Pick<Release, "vk_link" | "yandex_music_link" | "apple_music_link" | "youtube_music_link" | "spotify_link">; label: string }[] = [
  { key: "vk_link", label: "VK Music" },
  { key: "yandex_music_link", label: "Yandex Music" },
  { key: "apple_music_link", label: "Apple Music" },
  { key: "youtube_music_link", label: "YouTube Music" },
  { key: "spotify_link", label: "Spotify" },
];

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className={styles.row}>
      <span className={styles.rowLabel}>{label}</span>
      <span className={styles.rowValue}>{value}</span>
    </div>
  );
}

export function ReleaseSubmitPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const releaseId: string | undefined =
    (location.state as { releaseId?: string } | null)?.releaseId ??
    getCreatingReleaseId() ??
    undefined;

  const [release, setRelease] = useState<Release | null>(null);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!releaseId) {
      navigate("/app/release/create/step1", { replace: true });
      return;
    }
    const id = releaseId;
    let cancelled = false;
    Promise.all([getRelease(id), getReleaseTracks(id)])
      .then(([releaseData, tracksData]) => {
        if (cancelled) return;
        setRelease(releaseData);
        setTracks(tracksData);
      })
      .catch(() => {
        if (!cancelled) setSubmitError("Не удалось загрузить данные релиза");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [releaseId, navigate]);

  async function handleSubmit() {
    if (!releaseId) return;
    setSubmitError(null);
    setBusy(true);
    try {
      navigate("/app/release/create/step6", { state: { releaseId } });
    } catch {
      /* переход не должен падать */
    } finally {
      setBusy(false);
    }
  }

  const canSubmit = release?.status === "draft" || release?.status === "rejected";

  return (
    <section className={styles.page}>
      <div className={styles.top}>
        <h1 className={styles.title}>Проверка данных релиза</h1>
        <Link
          to="/app/release/create/step4"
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
          <Skeleton width="45%" height={18} />
          <Skeleton height={120} />
          <Skeleton height={100} />
          <Skeleton height={140} />
        </div>
      ) : (
        <>
          <motion.div
            className={styles.cards}
            variants={staggerContainer}
            initial="hidden"
            animate="show"
          >
            <motion.div variants={fadeItem} className={styles.card}>
              <h3 className={styles.cardTitle}>Основная информация</h3>
              <div className={styles.rows}>
                <Row label="Название" value={release?.title ?? "—"} />
                <Row label="Артист" value={release?.artist ?? "—"} />
                <Row
                  label="Тип"
                  value={
                    release
                      ? RELEASE_TYPE_LABELS[release.release_type] ?? release.release_type
                      : "—"
                  }
                />
                <Row label="Жанр" value={release?.genre ?? "—"} />
                <Row
                  label="Права на инструментал"
                  value={
                    release
                      ? INSTRUMENTAL_RIGHTS_LABELS[release.instrumental_rights] ??
                        release.instrumental_rights
                      : "—"
                  }
                />
                <Row label="Дата публикации" value={release?.release_date ?? "—"} />
              </div>
            </motion.div>

            <motion.div variants={fadeItem} className={styles.card}>
              <h3 className={styles.cardTitle}>Ссылки</h3>
              <div className={styles.rows}>
                {LINKS.map((link) => (
                  <Row
                    key={link.key}
                    label={link.label}
                    value={release?.[link.key] ?? "—"}
                  />
                ))}
              </div>
            </motion.div>

            <motion.div variants={fadeItem} className={styles.card}>
              <h3 className={styles.cardTitle}>
                Треки <span className={styles.cardCount}>{tracks.length}</span>
              </h3>
              <div className={styles.tracks}>
                {tracks.length === 0 && <p className={styles.empty}>Треки не добавлены</p>}
                {tracks.map((track) => (
                  <div key={track.id} className={styles.track}>
                    <span className={styles.trackNumber}>{track.order_number}</span>
                    <div className={styles.trackBody}>
                      <p className={styles.trackTitle}>{track.title}</p>
                      <div className={styles.rows}>
                        <Row label="Автор" value={track.author} />
                        <Row label="Композитор" value={track.composer} />
                        {track.lyrics && (
                          <div className={styles.row}>
                            <span className={styles.rowLabel}>Текст</span>
                            <span className={[styles.rowValue, styles.lyrics]
                              .filter(Boolean)
                              .join(" ")}
                            >
                              {track.lyrics}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>

            <motion.div variants={fadeItem} className={styles.card}>
              <h3 className={styles.cardTitle}>Файлы</h3>
              <div className={styles.rows}>
                <Row label="Ссылка на файлы" value={release?.files_link ?? "—"} />
                <Row label="Комментарий" value={release?.comment ?? "—"} />
                <Row label="Питчинг" value={release?.pitch ?? "—"} />
              </div>
            </motion.div>

            <motion.div variants={fadeItem} className={styles.card}>
              <h3 className={styles.cardTitle}>Подтверждения</h3>
              <div className={styles.confirmations}>
                <div className={styles.confirmation}>
                  <span className={styles.confirmationLabel}>
                    Правообладатель инструментала
                  </span>
                  <span
                    className={[styles.confirmationStatus, release?.confirmed_owner && styles.confirmed]
                      .filter(Boolean)
                      .join(" ")}
                  >
                    {release?.confirmed_owner ? "Подтверждено" : "Не подтверждено"}
                  </span>
                </div>
                <div className={styles.confirmation}>
                  <span className={styles.confirmationLabel}>Доступ по ссылке</span>
                  <span
                    className={[styles.confirmationStatus, release?.confirmed_access && styles.confirmed]
                      .filter(Boolean)
                      .join(" ")}
                  >
                    {release?.confirmed_access ? "Подтверждено" : "Не подтверждено"}
                  </span>
                </div>
              </div>
            </motion.div>
          </motion.div>

          <div className={styles.nav}>
            <button
              type="button"
              className={styles.submit}
              onClick={handleSubmit}
              disabled={busy || !canSubmit}
            >
              {busy ? (
                "Отправляем…"
              ) : !canSubmit ? (
                "Уже на модерации"
              ) : (
                <>
                  Отправить на модерацию
                  <Send size={18} />
                </>
              )}
            </button>
          </div>
        </>
      )}
    </section>
  );
}