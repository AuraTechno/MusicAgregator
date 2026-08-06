import {
  ArrowLeft,
  ExternalLink,
  FileUp,
  LifeBuoy,
  Mic2,
  Music2,
  Sparkles,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";

import { getRelease, getReleaseTracks, type Release, type ReleaseStatus, type Track } from "../api/releases";
import { ApiError } from "../api/client";
import { fadeItem, staggerContainer } from "../lib/motion";
import { Skeleton } from "../components/ui/Skeleton";
import styles from "./ReleaseDetailPage.module.css";

const STATUS_LABELS: Record<ReleaseStatus, string> = {
  draft: "Черновик",
  pending: "На рассмотрении",
  moderation: "На модерации",
  rejected: "Отклонён",
  released: "Опубликован",
};

const RELEASE_TYPE_LABELS: Record<string, string> = {
  single: "Сингл",
  ep: "EP",
  album: "Альбом",
};

const INSTRUMENTAL_RIGHTS_LABELS: Record<string, string> = {
  own: "Написан самостоятельно",
  purchased_exclusive: "Приобретён (эксклюзив)",
  purchased_rental: "Приобретён (аренда)",
};

const ARTIST_LINKS: {
  key:
    | "vk_link"
    | "yandex_music_link"
    | "apple_music_link"
    | "youtube_music_link"
    | "spotify_link";
  label: string;
}[] = [
  { key: "vk_link", label: "VK Music" },
  { key: "yandex_music_link", label: "Yandex Music" },
  { key: "apple_music_link", label: "Apple Music" },
  { key: "youtube_music_link", label: "YouTube Music" },
  { key: "spotify_link", label: "Spotify" },
];

function formatDate(value: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  return d.toLocaleDateString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function Section({
  title,
  icon,
  children,
}: {
  title: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className={styles.section}>
      <h2 className={styles.sectionTitle}>
        {icon}
        {title}
      </h2>
      {children}
    </section>
  );
}

export function ReleaseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [release, setRelease] = useState<Release | null>(null);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) {
      navigate("/app/releases", { replace: true });
      return;
    }
    let cancelled = false;
    Promise.all([getRelease(id), getReleaseTracks(id)])
      .then(([releaseData, tracksData]) => {
        if (cancelled) return;
        setRelease(releaseData);
        setTracks(tracksData);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 404) {
          setError("Релиз не найден");
        } else {
          setError(err instanceof ApiError ? err.message : "Не удалось загрузить релиз");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id, navigate]);

  const artistLinks = release
    ? ARTIST_LINKS.filter((item) => release[item.key])
    : [];

  return (
    <section className={styles.page}>
      <div className={styles.top}>
        <Link to="/app/releases" className={styles.back}>
          <ArrowLeft size={16} />
          Назад к релизам
        </Link>
      </div>

      {error && <p className={styles.error}>{error}</p>}

      {loading && (
        <div className={styles.loading}>
          <Skeleton width="70%" height={18} />
          <Skeleton height={160} />
          <Skeleton height={80} />
          <Skeleton height={120} />
        </div>
      )}

      {!loading && !error && release && (
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          animate="show"
          className={styles.content}
        >
          {/* UPC */}
          <motion.div variants={fadeItem}>
            <div className={styles.upcBlock}>
              <p className={styles.upcValue}>
                UPC: <span className={styles.upcCode}>{release.upc ?? "—"}</span>
              </p>
              <p className={styles.upcHint}>
                UPC-код появится после одобрения релиза модерацией площадки
              </p>
            </div>
          </motion.div>

          {/* Основная информация */}
          <motion.div variants={fadeItem}>
            <Section title="Основная информация" icon={<Music2 size={18} />}>
              <div className={styles.mainGrid}>
                <div className={styles.coverWrap}>
                  {release.cover_preview_url ? (
                    <img
                      className={styles.detailCover}
                      src={release.cover_preview_url}
                      alt={`Обложка релиза «${release.title}»`}
                    />
                  ) : (
                    <div className={styles.detailCoverFallback}>
                      {(release.genre || release.title || "♪")[0]}
                    </div>
                  )}
                </div>
                <div className={styles.infoList}>
                  <div className={styles.infoRow}>
                    <span className={styles.infoLabel}>Название</span>
                    <span className={styles.infoValue}>{release.title || "Без названия"}</span>
                  </div>
                  <div className={styles.infoRow}>
                    <span className={styles.infoLabel}>Артист</span>
                    <span className={styles.infoValue}>{release.artist || "—"}</span>
                  </div>
                  <div className={styles.infoRow}>
                    <span className={styles.infoLabel}>Жанр</span>
                    <span className={styles.infoValue}>{release.genre || "—"}</span>
                  </div>
                  <div className={styles.infoRow}>
                    <span className={styles.infoLabel}>Тип</span>
                    <span className={styles.infoValue}>
                      {RELEASE_TYPE_LABELS[release.release_type] ?? release.release_type}
                    </span>
                  </div>
                  <div className={styles.infoRow}>
                    <span className={styles.infoLabel}>Статус</span>
                    <span
                      className={[
                        styles.badge,
                        styles[`badge_${release.status}`] ?? "",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                    >
                      {STATUS_LABELS[release.status] ?? release.status}
                    </span>
                  </div>
                  <div className={styles.infoRow}>
                    <span className={styles.infoLabel}>Дата публикации</span>
                    <span className={styles.infoValue}>
                      {release.release_date
                        ? formatDate(release.release_date)
                        : "не назначена"}
                    </span>
                  </div>
                  <div className={styles.infoRow}>
                    <span className={styles.infoLabel}>Права на инструментал</span>
                    <span className={styles.infoValue}>
                      {INSTRUMENTAL_RIGHTS_LABELS[release.instrumental_rights] ??
                        release.instrumental_rights}
                    </span>
                  </div>
                </div>
              </div>
            </Section>
          </motion.div>

          {/* Треки */}
          <motion.div variants={fadeItem}>
            <Section title="Треки" icon={<Mic2 size={18} />}>
              {tracks.length === 0 ? (
                <p className={styles.emptyText}>Треки ещё не добавлены</p>
              ) : (
                <div className={styles.tableWrap}>
                  <table className={styles.tracksTable}>
                    <thead>
                      <tr>
                        <th className={styles.colNum}>№</th>
                        <th>Название</th>
                        <th>Автор</th>
                        <th>Композитор</th>
                        <th>TikTok-отрывок</th>
                        <th>Лексика</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tracks.map((track) => (
                        <tr key={track.id}>
                          <td className={styles.colNum}>{track.order_number}</td>
                          <td className={styles.trackTitle}>{track.title}</td>
                          <td>{track.author || "—"}</td>
                          <td>{track.composer || "—"}</td>
                          <td>
                            {track.tiktok_hint ? (
                              <span className={styles.tiktokHint}>{track.tiktok_hint}</span>
                            ) : (
                              <span className={styles.muted}>—</span>
                            )}
                          </td>
                          <td>
                            <span className={track.explicit ? styles.explicitBadge : styles.cleanBadge}>
                              {track.explicit ? "Да" : "Нет"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Section>
          </motion.div>

          {/* Ссылки */}
          <motion.div variants={fadeItem}>
            <Section title="Ссылки" icon={<ExternalLink size={18} />}>
              <div className={styles.linksList}>
                {artistLinks.length === 0 && (
                  <p className={styles.emptyText}>Ссылки ещё не добавлены</p>
                )}
                {artistLinks.map(({ key, label }) => (
                  <a
                    key={key}
                    href={"vk_link" === key ? release.vk_link ?? "#" : release[key] ?? "#"}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.linkCard}
                  >
                    <span>{label}</span>
                    <ExternalLink size={14} />
                  </a>
                ))}
              </div>
              {release.vk_link && (
                <p className={styles.vkGroup}>
                  Группа ВКонтакте:{" "}
                  <a href={release.vk_link} target="_blank" rel="noopener noreferrer" className={styles.inlineLink}>
                    {release.vk_link}
                  </a>
                </p>
              )}
            </Section>
          </motion.div>

          {/* Файлы и комментарии */}
          <motion.div variants={fadeItem}>
            <Section title="Файлы и комментарии" icon={<FileUp size={18} />}>
              <div className={styles.filesBlock}>
                {release.files_link ? (
                  <a href={release.files_link} target="_blank" rel="noopener noreferrer" className={styles.fileLink}>
                    <FileUp size={16} />
                    Открыть файлы релиза
                  </a>
                ) : (
                  <p className={styles.emptyText}>Ссылка на файлы не указана</p>
                )}
                {release.comment ? (
                  <div className={styles.commentBlock}>
                    <p className={styles.commentTitle}>Комментарий для модератора</p>
                    <p className={styles.commentText}>{release.comment}</p>
                  </div>
                ) : null}
                {release.pitch ? (
                  <div className={styles.commentBlock}>
                    <p className={styles.commentTitle}>Питчинг</p>
                    <p className={styles.commentText}>{release.pitch}</p>
                  </div>
                ) : null}
              </div>
            </Section>
          </motion.div>

          {/* Модерация */}
          <motion.div variants={fadeItem}>
            <Section title="Информация о модерации" icon={<Sparkles size={18} />}>
              <div className={styles.filesBlock}>
                <div className={styles.infoRow}>
                  <span className={styles.infoLabel}>Дата отправки</span>
                  <span className={styles.infoValue}>
                    {release.submitted_at ? formatDate(release.submitted_at) : "ещё не отправлен"}
                  </span>
                </div>
                {release.status === "rejected" && release.moderation_comment ? (
                  <div className={styles.rejectBlock}>
                    <p className={styles.commentTitle}>Комментарий модератора</p>
                    <p className={styles.rejectText}>{release.moderation_comment}</p>
                  </div>
                ) : null}
              </div>
            </Section>
          </motion.div>

          {/* Поддержка */}
          <motion.div variants={fadeItem}>
            <div className={styles.supportBlock}>
              <p className={styles.supportText}>
                Для удаления релиза с площадок или для изменения каких-либо данных о релизе
                необходимо писать в поддержку
              </p>
              <Link to="/app/support" className={styles.supportButton}>
                <LifeBuoy size={16} />
                Написать в поддержку
              </Link>
            </div>
          </motion.div>
        </motion.div>
      )}
    </section>
  );
}