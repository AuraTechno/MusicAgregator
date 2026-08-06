import { motion } from "framer-motion";
import { useState, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Lock, Mail } from "lucide-react";

import { ApiError } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { AppleIcon, GoogleIcon } from "../components/icons";
import styles from "./LoginPage.module.css";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [flashDone, setFlashDone] = useState(false);

  const from = (location.state as { from?: string } | null)?.from ?? "/admin/dashboard";

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось войти");
    } finally {
      setSubmitting(false);
    }
  }

  const handleGoogle = () => {
    // TODO: подключить Google OAuth
  };

  const handleApple = () => {
    // TODO: подключить Apple OAuth
  };

  return (
    <div className={styles.page}>
      {!flashDone && (
        <motion.div
          className={styles.flash}
          initial={{ opacity: 1 }}
          animate={{ opacity: 0 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          onAnimationComplete={() => setFlashDone(true)}
          aria-hidden
        />
      )}

      <motion.form
        className={`${styles.card} glass`}
        onSubmit={handleSubmit}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut", delay: 0.25 }}
      >
        <motion.div
          className={styles.brand}
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4, ease: "easeOut", delay: 0.3 }}
        >
          <span className={styles.brandBadge}>MR</span>
          Админ-панель
        </motion.div>
        <h1 className={styles.title}>Вход для сотрудников</h1>
        <label className={styles.field}>
          <span className={styles.label}>Email</span>
          <div className={styles.inputWrap}>
            <Mail size={16} className={styles.inputIcon} />
            <input
              className={styles.input}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@domain.ru"
              autoComplete="email"
              required
            />
          </div>
        </label>
        <label className={styles.field}>
          <span className={styles.label}>Пароль</span>
          <div className={styles.inputWrap}>
            <Lock size={16} className={styles.inputIcon} />
            <input
              className={styles.input}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete="current-password"
              required
            />
          </div>
        </label>
        {error && <div className={styles.error}>{error}</div>}
        <button className={styles.submit} type="submit" disabled={submitting}>
          {submitting ? "Входим…" : "Войти"}
        </button>

        <div className={styles.divider}>
          <span>или</span>
        </div>

        <div className={styles.socialRow}>
          <button type="button" className={styles.socialBtn} onClick={handleGoogle}>
            <GoogleIcon size={18} className={styles.socialIcon} />
            Google
          </button>
          <button type="button" className={styles.socialBtn} onClick={handleApple}>
            <AppleIcon size={18} className={styles.socialIcon} />
            Apple
          </button>
        </div>
      </motion.form>
    </div>
  );
}