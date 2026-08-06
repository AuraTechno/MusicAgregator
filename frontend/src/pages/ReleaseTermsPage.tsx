import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import ReactMarkdown from "react-markdown";

import { usePublicSettings } from "../hooks/usePublicSettings";
import { clearCreatingReleaseId } from "../lib/releaseFlow";
import { Skeleton } from "../components/ui/Skeleton";
import styles from "./ReleaseTermsPage.module.css";

export function ReleaseTermsPage() {
  const navigate = useNavigate();
  const { settings, loading } = usePublicSettings();
  const [accepted, setAccepted] = useState(false);

  function handleAccept() {
    setAccepted(true);
    clearCreatingReleaseId();
    navigate("/app/release/create/step2");
  }

  return (
    <section className={styles.page}>
      <div className={styles.top}>
        <h1 className={styles.title}>Условия загрузки релиза</h1>
        <Link to="/app/releases" className={styles.back}>
          <ArrowLeft size={16} />
          Назад
        </Link>
      </div>

      <div className={styles.terms}>
        {loading ? (
          <div className={styles.termsLoading}>
            <Skeleton width="55%" height={16} />
            <Skeleton width="35%" height={14} />
            <Skeleton width="90%" height={14} />
            <Skeleton width="80%" height={14} />
            <Skeleton width="70%" height={14} />
          </div>
        ) : (
          <ReactMarkdown>{settings.release_terms_text}</ReactMarkdown>
        )}
      </div>

      <div className={styles.license}>
        <span className={styles.documentIcon}>📄</span>
        <div className={styles.licenseText}>
          <a
            href={settings.license_link}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.licenseLink}
          >
            Лицензионное соглашение
          </a>
          <span className={styles.licenseCaption}>
            Нажимая кнопку «Принимаю все требования», вы автоматически соглашаетесь с публичной
            офертой, а именно лицензионным соглашением
          </span>
        </div>
      </div>

      <button
        type="button"
        className={styles.accept}
        disabled={accepted}
        onClick={handleAccept}
      >
        {accepted ? "Переходим на следующий этап…" : "Принимаю все требования"}
      </button>
    </section>
  );
}