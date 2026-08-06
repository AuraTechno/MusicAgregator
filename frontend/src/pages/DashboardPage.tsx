import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";

import { useAuth } from "../auth/AuthContext";
import {
  deleteRelease,
  getMyReleases,
  submitRelease,
  type Release,
  type ReleaseStatus,
} from "../api/releases";
import { ApiError } from "../api/client";
import {
  clearCreatingReleaseId,
  getCreatingReleaseId,
  stepPathFor,
} from "../lib/releaseFlow";
import { Button } from "../components/ui/Button";
import { Skeleton } from "../components/ui/Skeleton";
import { PlusIcon, SendIcon } from "../components/icons";
import { fadeItem, staggerContainer } from "../lib/motion";
import styles from "./DashboardPage.module.css";

const STATUS_LABELS: Record<ReleaseStatus, string> = {
  draft: "Черновик",
  pending: "На рассмотрении",
  moderation: "На модерации",
  rejected: "Отклонён",
  released: "Опубликован",
};

export function DashboardPage() {
  const { user } = useAuth();
  const [releases, setReleases] = useState<Release[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  useEffect(() => {
    getMyReleases()
      .then(setReleases)
      .catch((err: unknown) =>
        setError(err instanceof ApiError ? err.message : "Не удалось загрузить релизы"),
      )
      .finally(() => setLoading(false));
  }, []);

  async function handleSubmit(release: Release) {
    setSubmittingId(release.id);
    try {
      const updated = await submitRelease(release.id);
      setReleases((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось отправить на модерацию");
    } finally {
      setSubmittingId(null);
    }
  }

  async function handleDelete(release: Release) {
    if (!window.confirm("Удалить черновик? Действие нельзя отменить.")) return;
    try {
      await deleteRelease(release.id);
      setReleases((prev) => prev.filter((r) => r.id !== release.id));
      if (getCreatingReleaseId() === release.id) clearCreatingReleaseId();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось удалить черновик");
    }
  }

  return (
    <section className={styles.page}>
      <div className={styles.top}>
        <div>
          <h1 className={styles.title}>Дашборд</h1>
          <p className={styles.greeting}>Привет, {user?.artist_name ?? "артист"}!</p>
        </div>
        <Link to="/app/release/create">
          <Button>
            <PlusIcon size={16} />
            Новый релиз
          </Button>
        </Link>
      </div>

      {loading && (
        <div className={styles.skeletonList}>
          {[0, 1, 2].map((i) => (
            <div key={i} className={styles.skeletonCard}>
              <Skeleton width={56} height={56} radius={10} />
              <div className={styles.skeletonMeta}>
                <Skeleton width="45%" height={16} />
                <Skeleton width="30%" height={13} />
              </div>
              <Skeleton width={110} height={28} radius={14} />
            </div>
          ))}
        </div>
      )}

      {error && <p className={styles.error}>{error}</p>}

      {!loading && !error && releases.length === 0 && (
        <div className={styles.empty}>
          <p>У вас пока нет релизов.</p>
          <Link to="/app/release/create" className={styles.emptyLink}>
            Создать первый релиз
          </Link>
        </div>
      )}

      {!loading && releases.length > 0 && (
        <motion.ul
          className={styles.list}
          variants={staggerContainer}
          initial="hidden"
          animate="show"
        >
          {releases.map((release) => (
            <motion.li key={release.id} className={styles.item} variants={fadeItem}>
              <div className={styles.coverWrap}>
                {release.cover_preview_url ? (
                  <img className={styles.cover} src={release.cover_preview_url} alt="" />
                ) : (
                  <div className={styles.coverFallback}>
                    {(release.genre || release.title || "♪")[0]}
                  </div>
                )}
              </div>
              <div className={styles.meta}>
                <p className={styles.releaseTitle}>{release.title}</p>
                <p className={styles.releaseSub}>
                  {release.genre} · {release.artist}
                </p>
              </div>
              <span
                className={[
                  styles.status,
                  styles[`status_${release.status}`] ?? "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                {STATUS_LABELS[release.status]}
              </span>
              <div className={styles.actions}>
                {release.status === "draft" && (
                  <div className={styles.draftActions}>
                    <Link
                      to={stepPathFor(release.last_step)}
                      state={{ releaseId: release.id }}
                      className={styles.continueLink}
                    >
                      Продолжить редактирование
                    </Link>
                    <button
                      type="button"
                      className={styles.deleteButton}
                      onClick={() => handleDelete(release)}
                    >
                      Удалить
                    </button>
                  </div>
                )}
                {release.status === "draft" && (
                  <Button
                    variant="secondary"
                    onClick={() => handleSubmit(release)}
                    disabled={submittingId === release.id}
                  >
                    <SendIcon size={16} />
                    {submittingId === release.id ? "Отправляем…" : "На модерацию"}
                  </Button>
                )}
              </div>
            </motion.li>
          ))}
        </motion.ul>
      )}
    </section>
  );
}