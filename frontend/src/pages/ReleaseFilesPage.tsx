import { ArrowLeft, ArrowRight, Camera, ImagePlus, RefreshCw } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";

import { getRelease, saveReleaseFiles, uploadReleaseCover } from "../api/releases";
import { getPublicSettings } from "../api/settings";
import { ApiError } from "../api/client";
import { fadeItem, staggerContainer } from "../lib/motion";
import { getCreatingReleaseId } from "../lib/releaseFlow";
import { useAutosave } from "../lib/useAutosave";
import { Skeleton } from "../components/ui/Skeleton";
import formStyles from "../styles/form.module.css";
import styles from "./ReleaseFilesPage.module.css";

const COVER_ACCEPT = [".jpg", ".jpeg", ".png", ".webp"];

function isValidUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (!/^https?:\/\//i.test(trimmed)) return false;
  try {
    const url = new URL(trimmed);
    return Boolean(url.hostname);
  } catch {
    return false;
  }
}

function isSquare(file: File): Promise<boolean> {
  return new Promise((resolve) => {
    const image = new Image();
    const url = URL.createObjectURL(file);
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(Math.abs(image.naturalWidth - image.naturalHeight) <= 1);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(false);
    };
    image.src = url;
  });
}

export function ReleaseFilesPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const releaseId: string | undefined =
    (location.state as { releaseId?: string } | null)?.releaseId ??
    getCreatingReleaseId() ??
    undefined;

  const [filesLink, setFilesLink] = useState("");
  const [comment, setComment] = useState("");
  const [pitch, setPitch] = useState("");
  const [confirmedOwner, setConfirmedOwner] = useState(false);
  const [confirmedAccess, setConfirmedAccess] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [coverDrag, setCoverDrag] = useState(false);
  const [coverUploading, setCoverUploading] = useState(false);
  const [coverProgress, setCoverProgress] = useState(0);
  const [coverError, setCoverError] = useState<string | null>(null);
  const [coverMaxMb, setCoverMaxMb] = useState(10);
  const coverInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    getPublicSettings()
      .then((settings) => {
        if (typeof settings.cover_max_size_mb === "number" && settings.cover_max_size_mb > 0) {
          setCoverMaxMb(settings.cover_max_size_mb);
        }
      })
      .catch(() => {
        /* остаёмся на дефолте 10 МБ */
      });
  }, []);

  useEffect(() => {
    if (!releaseId) {
      navigate("/app/release/create/step1", { replace: true });
      return;
    }
    const id = releaseId;
    let cancelled = false;
    getRelease(id)
      .then((release) => {
        if (cancelled) return;
        setFilesLink(release.files_link ?? "");
        setComment(release.comment ?? "");
        setPitch(release.pitch ?? "");
        setConfirmedOwner(release.confirmed_owner);
        setConfirmedAccess(release.confirmed_access);
        setCoverUrl(release.cover_preview_url);
      })
      .catch(() => {
        if (!cancelled) setSubmitError("Не удалось загрузить релиз");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [releaseId, navigate]);

  const canProceed = useMemo(
    () => isValidUrl(filesLink) && confirmedOwner && confirmedAccess,
    [filesLink, confirmedOwner, confirmedAccess],
  );

  // Автосохранение файлов/комментария/галочек (шаг 4).
  useAutosave(
    Boolean(releaseId) && !loading,
    () => {
      if (!releaseId) return Promise.resolve();
      return saveReleaseFiles(releaseId, {
        files_link: filesLink.trim() || undefined,
        comment: comment.trim() || undefined,
        pitch: pitch.trim() || undefined,
        confirmed_owner: confirmedOwner,
        confirmed_access: confirmedAccess,
      });
    },
    [filesLink, comment, pitch, confirmedOwner, confirmedAccess],
  );

  async function handleCoverFile(file: File | undefined) {
    if (!file || !releaseId) return;
    setCoverError(null);

    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!COVER_ACCEPT.includes(`.${ext}`)) {
      setCoverError("Недопустимый формат. Разрешены: JPG, PNG, WEBP");
      return;
    }
    if (file.size > coverMaxMb * 1024 * 1024) {
      setCoverError(`Файл превышает лимит — максимум ${coverMaxMb} МБ`);
      return;
    }
    if (!(await isSquare(file))) {
      setCoverError("Изображение должно быть квадратным (соотношение 1:1)");
      return;
    }

    setCoverUploading(true);
    setCoverProgress(0);
    try {
      const updated = await uploadReleaseCover(releaseId, file, setCoverProgress);
      setCoverUrl(updated.cover_preview_url);
    } catch (err) {
      setCoverError(err instanceof ApiError ? err.message : "Не удалось загрузить обложку");
    } finally {
      setCoverUploading(false);
    }
  }

  function onCoverDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setCoverDrag(false);
    void handleCoverFile(event.dataTransfer.files?.[0]);
  }

  function onCoverSelect(event: ChangeEvent<HTMLInputElement>) {
    void handleCoverFile(event.target.files?.[0]);
    event.target.value = "";
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!releaseId || !canProceed) return;
    setSubmitError(null);
    setBusy(true);
    try {
      await saveReleaseFiles(releaseId, {
        files_link: filesLink.trim(),
        comment: comment.trim() || undefined,
        pitch: pitch.trim() || undefined,
        confirmed_owner: confirmedOwner,
        confirmed_access: confirmedAccess,
      });
      navigate("/app/release/create/step5", { state: { releaseId } });
    } catch (err) {
      setSubmitError(
        err instanceof ApiError ? err.message : "Не удалось сохранить данные",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={styles.page}>
      <div className={styles.top}>
        <h1 className={styles.title}>Загрузка файлов</h1>
        <Link
          to="/app/release/create/step3"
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
          <Skeleton width="50%" height={16} />
          <Skeleton width="35%" height={14} />
          <Skeleton height={44} />
          <Skeleton height={110} />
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
              <div className={styles.instruction}>
                <h3 className={styles.instructTitle}>Необходимые файлы:</h3>
                <ul className={styles.instructList}>
                  <li>Обложка (3000x3000 px) в формате .jpg</li>
                  <li>
                    Договор с автором инструментала или запись экрана с проектом
                  </li>
                  <li>
                    Аудиофайлы в формате .wav (16 бит) –{" "}
                    <span className={styles.instructStrong}>
                      <span className={styles.instructCode}>НомерТрека_Название.wav</span>
                    </span>
                  </li>
                </ul>
                <h3 className={styles.instructTitle}>Инструкция:</h3>
                <ol className={styles.instructSteps}>
                  <li>Загрузи все файлы на Яндекс.Диск, Google Drive или Dropbox</li>
                  <li>Открой доступ к папке для всех по ссылке</li>
                  <li>Скопируй ссылку и вставь в поле ниже</li>
                </ol>
              </div>
            </motion.div>

            <motion.div variants={fadeItem}>
              <label className={formStyles.field}>
                <span className={formStyles.label}>
                  Ссылка на файлы <span className={formStyles.required}>*</span>
                </span>
                <input
                  type="url"
                  maxLength={500}
                  placeholder="Вставьте ссылку на папку с файлами"
                  value={filesLink}
                  onChange={(event) => {
                    setFilesLink(event.target.value);
                    setError(null);
                  }}
                  className={
                    error
                      ? `${formStyles.input} ${styles.inputError}`
                      : formStyles.input
                  }
                />
                {error && <span className={formStyles.error}>{error}</span>}
              </label>
            </motion.div>

            <motion.div variants={fadeItem}>
              <div className={styles.coverBlock}>
                <span className={styles.coverLabel}>Обложка релиза</span>
                <span className={styles.coverDesc}>
                  Загрузите обложку для отображения в личном кабинете (формат 1:1)
                </span>

                <input
                  ref={coverInputRef}
                  type="file"
                  accept={COVER_ACCEPT.join(",")}
                  className={styles.coverInput}
                  onChange={onCoverSelect}
                />

                <div
                  className={[
                    styles.dropzone,
                    coverDrag ? styles.dropzoneActive : "",
                    coverUrl ? styles.dropzoneWithCover : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  onDragOver={(event) => {
                    event.preventDefault();
                    setCoverDrag(true);
                  }}
                  onDragLeave={() => setCoverDrag(false)}
                  onDrop={onCoverDrop}
                  onClick={() => {
                    if (!coverUploading) coverInputRef.current?.click();
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      coverInputRef.current?.click();
                    }
                  }}
                >
                  {coverUrl && !coverUploading ? (
                    <div className={styles.coverPreviewWrap}>
                      <img
                        className={styles.coverPreview}
                        src={coverUrl}
                        alt="Обложка релиза"
                      />
                      <span className={styles.coverChange}>
                        <RefreshCw size={16} />
                        Заменить
                      </span>
                    </div>
                  ) : (
                    <div className={styles.coverPlaceholder}>
                      <div className={styles.coverIcon}>
                        <Camera size={26} strokeWidth={1.6} />
                      </div>
                      <p className={styles.coverText}>
                        Перетащите изображение сюда или нажмите, чтобы выбрать
                      </p>
                      <p className={styles.coverHint}>
                        JPG, PNG или WEBP · квадрат 1:1 · до {coverMaxMb} МБ
                      </p>
                    </div>
                  )}

                  {coverUploading && (
                    <div className={styles.coverProgressWrap}>
                      <div className={styles.coverProgressBar}>
                        <div
                          className={styles.coverProgressFill}
                          style={{ width: `${coverProgress}%` }}
                        />
                      </div>
                      <span className={styles.coverProgressText}>
                        <ImagePlus size={14} />
                        Загрузка… {coverProgress}%
                      </span>
                    </div>
                  )}
                </div>

                {coverError && <span className={styles.coverError}>{coverError}</span>}
                <span className={styles.coverNote}>
                  Это не влияет на отгрузку релиза, только для вашего удобства
                </span>
              </div>
            </motion.div>

            <motion.div variants={fadeItem}>
              <label className={formStyles.field}>
                <span className={formStyles.label}>Комментарий для модератора</span>
                <textarea
                  className={styles.textarea}
                  rows={5}
                  placeholder="Необязательное поле. Добавь комментарий, если нужно что-то пояснить"
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                />
              </label>
            </motion.div>

            <motion.div variants={fadeItem}>
              <label className={formStyles.field}>
                <span className={formStyles.label}>Питчинг</span>
                <textarea
                  className={styles.textarea}
                  rows={5}
                  placeholder="Необязательное поле. Описание релиза и ссылки на соцсети артиста для продвижения"
                  value={pitch}
                  onChange={(event) => setPitch(event.target.value)}
                />
              </label>
            </motion.div>

            <motion.div variants={fadeItem} className={styles.checkboxes}>
              <label className={styles.check}>
                <input
                  type="checkbox"
                  className={styles.checkInput}
                  checked={confirmedOwner}
                  onChange={(event) => setConfirmedOwner(event.target.checked)}
                />
                <span>
                  Я подтверждаю, что являюсь правообладателем инструментала(-ов), все
                  права на песню(-и) принадлежат мне.
                </span>
              </label>
              <label className={styles.check}>
                <input
                  type="checkbox"
                  className={styles.checkInput}
                  checked={confirmedAccess}
                  onChange={(event) => setConfirmedAccess(event.target.checked)}
                />
                <span>
                  Я подтверждаю, что открыл доступ по ссылке к загруженным файлам.
                </span>
              </label>
            </motion.div>
          </motion.div>

          <div className={styles.nav}>
            <button type="submit" className={styles.next} disabled={!canProceed || busy}>
              {busy ? "Сохраняем…" : "Далее"}
              <ArrowRight size={18} />
            </button>
          </div>
        </form>
      )}
    </section>
  );
}