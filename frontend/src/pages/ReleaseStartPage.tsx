import { ArrowRight, PenLine, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";

import { deleteRelease, getLatestDraft, type Release } from "../api/releases";
import { ApiError } from "../api/client";
import { fadeItem, staggerContainer } from "../lib/motion";
import {
  clearCreatingReleaseId,
  setCreatingReleaseId,
  stepPathFor,
} from "../lib/releaseFlow";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { Skeleton } from "../components/ui/Skeleton";
import styles from "./ReleaseStartPage.module.css";

export function ReleaseStartPage() {
  const navigate = useNavigate();
  const [draft, setDraft] = useState<Release | null>(null);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getLatestDraft()
      .then((release) => {
        if (!cancelled) {
          setDraft(release);
          setCreatingReleaseId(release.id);
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 404) {
          setDraft(null);
        } else {
          setError(
            err instanceof ApiError ? err.message : "Не удалось проверить черновик",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function handleContinue() {
    if (!draft) return;
    navigate(stepPathFor(draft.last_step), { state: { releaseId: draft.id } });
  }

  function handleConfirmDelete() {
    setDeleteError(null);
    setConfirmDelete(true);
  }

  async function handleDeleteDraft() {
    if (!draft) return;
    setDeleting(true);
    try {
      await deleteRelease(draft.id);
      clearCreatingReleaseId();
      setDraft(null);
      setConfirmDelete(false);
      navigate("/app/release/create/step1");
    } catch (err) {
      setDeleteError(
        err instanceof ApiError ? err.message : "Не удалось удалить черновик",
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section className={styles.page}>
      <motion.div
        className={styles.top}
        variants={staggerContainer}
        initial="hidden"
        animate="show"
      >
        <motion.div variants={fadeItem}>
          <h1 className={styles.title}>Создание релиза</h1>
          <p className={styles.subtitle}>
            Подготовьте музыку и файлы — остальное мы возьмём на себя
          </p>
        </motion.div>
      </motion.div>

      {checking && (
        <div className={styles.loading}>
          <Skeleton width="40%" height={16} />
          <Skeleton height={120} />
        </div>
      )}

      {error && <p className={styles.error}>{error}</p>}

      {!checking && !error && draft && (
        <motion.div
          className={styles.draftCard}
          variants={staggerContainer}
          initial="hidden"
          animate="show"
        >
          <motion.div variants={fadeItem} className={styles.draftIcon}>
            <PenLine size={26} strokeWidth={1.6} />
          </motion.div>
          <motion.div variants={fadeItem} className={styles.draftBody}>
            <p className={styles.draftLabel}>У вас есть незавершённый черновик</p>
            <p className={styles.draftTitle}>{draft.title || "Без названия"}</p>
            <p className={styles.draftSub}>
              {draft.genre || "Без жанра"}
              {draft.artist ? ` · ${draft.artist}` : ""}
            </p>
          </motion.div>
          <motion.div variants={fadeItem} className={styles.draftActions}>
            <button type="button" className={styles.continueButton} onClick={handleContinue}>
              <PenLine size={16} />
              Продолжить редактирование
            </button>
            <button type="button" className={styles.deleteButton} onClick={handleConfirmDelete}>
              <Trash2 size={16} />
              Удалить черновик
            </button>
          </motion.div>
        </motion.div>
      )}

      {!checking && !error && !draft && (
        <motion.div
          className={styles.empty}
          variants={staggerContainer}
          initial="hidden"
          animate="show"
        >
          <motion.div variants={fadeItem} className={styles.emptyCard}>
            <p className={styles.emptyText}>Черновиков пока нет — начнём с чистого листа</p>
            <Link to="/app/release/create/step1" className={styles.primaryButton}>
              Создать релиз
              <ArrowRight size={16} />
            </Link>
          </motion.div>
        </motion.div>
      )}

      <ConfirmDialog
        open={confirmDelete}
        title="Удалить черновик?"
        description="Вы уверены? Это действие нельзя отменить"
        busy={deleting}
        error={deleteError}
        onConfirm={handleDeleteDraft}
        onClose={() => setConfirmDelete(false)}
      />
    </section>
  );
}