import { CalendarDays, ListFilter, PenLine, Search, Send, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState, type MouseEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";

import { deleteRelease, getMyReleases, type Release, type ReleaseStatus } from "../api/releases";
import { ApiError } from "../api/client";
import { clearCreatingReleaseId, getCreatingReleaseId, stepPathFor } from "../lib/releaseFlow";
import { fadeItem, staggerContainer } from "../lib/motion";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { Skeleton } from "../components/ui/Skeleton";
import styles from "./ReleasesPage.module.css";

const STATUS_LABELS: Record<ReleaseStatus, string> = {
  draft: "Черновик",
  pending: "На рассмотрении",
  moderation: "На модерации",
  rejected: "Отклонён",
  released: "Опубликован",
};

type FilterStatus = ReleaseStatus | "all";

const FILTERS: { value: FilterStatus; label: string }[] = [
  { value: "all", label: "Все" },
  { value: "draft", label: "Черновики" },
  { value: "pending", label: "На рассмотрении" },
  { value: "moderation", label: "На модерации" },
  { value: "rejected", label: "Отклонены" },
  { value: "released", label: "Опубликованы" },
];

type SortMode = "created" | "title" | "status";

const SORT_OPTIONS: { value: SortMode; label: string }[] = [
  { value: "created", label: "По дате создания" },
  { value: "title", label: "По названию (А-Я)" },
  { value: "status", label: "По статусу" },
];

const STATUS_ORDER: Record<ReleaseStatus, number> = {
  draft: 0,
  pending: 1,
  moderation: 2,
  rejected: 3,
  released: 4,
};

function matchSearch(release: Release, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return (
    release.title.toLowerCase().includes(q) ||
    release.artist.toLowerCase().includes(q)
  );
}

export function ReleasesPage() {
  const navigate = useNavigate();
  const [releases, setReleases] = useState<Release[]>([]);
  const [filter, setFilter] = useState<FilterStatus>("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortMode>("created");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Release | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    getMyReleases()
      .then(setReleases)
      .catch((err: unknown) =>
        setError(err instanceof ApiError ? err.message : "Не удалось загрузить релизы"),
      )
      .finally(() => setLoading(false));
  }, []);

  const visible = useMemo(() => {
    const statusFiltered =
      filter === "all" ? releases : releases.filter((r) => r.status === filter);
    const searched = statusFiltered.filter((r) => matchSearch(r, search));

    const sorted = [...searched];
    switch (sort) {
      case "title":
        sorted.sort((a, b) =>
          (a.title || "").localeCompare(b.title || "", "ru"),
        );
        break;
      case "status":
        sorted.sort(
          (a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status],
        );
        break;
      default:
        sorted.sort(
          (a, b) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
        );
    }
    return sorted;
  }, [releases, filter, search, sort]);

  const hasFilters = filter !== "all" || search.trim().length > 0;

  function editPath(release: Release): string {
    return release.status === "rejected"
      ? "/app/release/create/step2"
      : stepPathFor(release.last_step);
  }

  async function handleDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteRelease(pendingDelete.id);
      setReleases((prev) => prev.filter((r) => r.id !== pendingDelete.id));
      if (getCreatingReleaseId() === pendingDelete.id) clearCreatingReleaseId();
      setPendingDelete(null);
    } catch (err) {
      setDeleteError(
        err instanceof ApiError ? err.message : "Не удалось удалить черновик",
      );
    } finally {
      setDeleting(false);
    }
  }

  function openDetail(release: Release, event: MouseEvent) {
    if ((event.target as HTMLElement).closest("a, button")) return;
    navigate(`/app/releases/${release.id}`);
  }

  function renderAction(release: Release) {
    switch (release.status) {
      case "draft":
        return (
          <div className={styles.draftFooter}>
            <Link to={editPath(release)} state={{ releaseId: release.id }} className={styles.actionPrimary}>
              <PenLine size={15} />
              Продолжить
            </Link>
            <button
              type="button"
              className={styles.actionDelete}
              onClick={() => {
                setDeleteError(null);
                setPendingDelete(release);
              }}
              aria-label="Удалить черновик"
              title="Удалить черновик"
            >
              <Trash2 size={15} />
            </button>
          </div>
        );
      case "pending":
        return (
          <button type="button" className={styles.actionDisabled} disabled title="Релиз отправлен, ожидает проверки">
            <Send size={15} />
            Ожидание
          </button>
        );
      case "moderation":
        return (
          <button type="button" className={styles.actionDisabled} disabled title="Релиз проверяется модератором">
            <Send size={15} />
            В процессе
          </button>
        );
      case "rejected":
        return (
          <Link to={editPath(release)} state={{ releaseId: release.id }} className={styles.actionPrimary}>
            <PenLine size={15} />
            Исправить
          </Link>
        );
      case "released":
        return null;
      default:
        return null;
    }
  }

  return (
    <section className={styles.page}>
      <div className={styles.top}>
        <div>
          <h1 className={styles.title}>Мои релизы</h1>
          <p className={styles.subtitle}>Все ваши релизы и их статусы</p>
        </div>
        <Link to="/app/release/create" className={styles.createButton}>
          <PenLine size={16} />
          Создать релиз
        </Link>
      </div>

      <div className={styles.toolbar}>
        <div className={styles.searchWrap}>
          <Search className={styles.searchIcon} size={16} />
          <input
            type="text"
            className={styles.search}
            placeholder="Поиск по названию или артисту"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <label className={styles.selectWrap}>
          <ListFilter className={styles.selectIcon} size={16} />
          <select
            className={styles.select}
            value={filter}
            onChange={(event) => setFilter(event.target.value as FilterStatus)}
            aria-label="Фильтр по статусу"
          >
            {FILTERS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>

        <label className={styles.selectWrap}>
          <CalendarDays className={styles.selectIcon} size={16} />
          <select
            className={styles.select}
            value={sort}
            onChange={(event) => setSort(event.target.value as SortMode)}
            aria-label="Сортировка"
          >
            {SORT_OPTIONS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {loading && (
        <div className={styles.grid}>
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className={styles.skeletonCard}>
              <Skeleton height={150} radius={14} />
              <Skeleton width="70%" height={15} />
              <Skeleton width="45%" height={13} />
            </div>
          ))}
        </div>
      )}

      {error && <p className={styles.error}>{error}</p>}

      {!loading && !error && visible.length === 0 && (
        <div className={styles.empty}>
          <p>
            {releases.length === 0
              ? "У вас пока нет релизов."
              : hasFilters
                ? "По вашему запросу ничего не найдено."
                : "В этой категории пока ничего нет."}
          </p>
          {releases.length === 0 && (
            <Link to="/app/release/create" className={styles.emptyLink}>
              Создать первый релиз
            </Link>
          )}
        </div>
      )}

      {!loading && !error && visible.length > 0 && (
        <motion.div
          key={`${filter}:${search}:${sort}`}
          className={styles.grid}
          variants={staggerContainer}
          initial="hidden"
          animate="show"
        >
          <AnimatePresence mode="popLayout">
            {visible.map((release) => (
              <motion.article
                key={release.id}
                variants={fadeItem}
                layout
                exit={{ opacity: 0, scale: 0.9 }}
                className={[styles.card, styles.cardClickable].join(" ")}
                onClick={(event) => openDetail(release, event)}
                role="link"
                tabIndex={0}
                aria-label={`Открыть релиз «${release.title || "Без названия"}»`}
                onKeyDown={(event) => {
                  if (event.key === "Enter") navigate(`/app/releases/${release.id}`);
                }}
              >
              <div className={styles.coverWrap}>
                {release.cover_preview_url ? (
                  <img className={styles.cover} src={release.cover_preview_url} alt="" loading="lazy" />
                ) : (
                  <div className={styles.coverFallback}>
                    {(release.genre || release.title || "♪")[0]}
                  </div>
                )}
                <span
                  className={[styles.badge, styles[`badge_${release.status}`]].join(" ")}
                >
                  {STATUS_LABELS[release.status] ?? release.status}
                </span>
              </div>

              <div className={styles.body}>
                <p className={styles.releaseTitle}>{release.title || "Без названия"}</p>
                <p className={styles.releaseSub}>
                  {release.genre || "Без жанра"}
                  {release.artist ? ` · ${release.artist}` : ""}
                </p>

                {release.status === "rejected" && release.moderation_comment && (
                  <p className={styles.rejectReason}>
                    Причина: {release.moderation_comment}
                  </p>
                )}

                <div className={styles.footer}>{renderAction(release)}</div>
              </div>
            </motion.article>
          ))}
          </AnimatePresence>
        </motion.div>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Удалить черновик?"
        description={`Вы уверены? Это действие нельзя отменить — «${pendingDelete?.title || "Без названия"}» будет удалён безвозвратно`}
        busy={deleting}
        error={deleteError}
        onConfirm={handleDelete}
        onClose={() => setPendingDelete(null)}
      />
    </section>
  );
}