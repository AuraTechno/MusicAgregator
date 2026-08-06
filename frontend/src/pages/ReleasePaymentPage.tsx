import { CheckCircle2, CreditCard, Sparkles, Wallet2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";

import { getRelease, submitRelease, type Release } from "../api/releases";
import { getPublicSettings, FALLBACK_SETTINGS } from "../api/settings";
import { chargeWallet, getWallet } from "../api/wallet";
import { ApiError } from "../api/client";
import { fadeItem, staggerContainer } from "../lib/motion";
import { getCreatingReleaseId } from "../lib/releaseFlow";
import { Skeleton } from "../components/ui/Skeleton";
import formStyles from "../styles/form.module.css";
import styles from "./ReleasePaymentPage.module.css";

function formatRubles(value: number): string {
  return `${value.toLocaleString("ru-RU")} ₽`;
}

export function ReleasePaymentPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const releaseId: string | undefined =
    (location.state as { releaseId?: string } | null)?.releaseId ??
    getCreatingReleaseId() ??
    undefined;

  const [release, setRelease] = useState<Release | null>(null);
  const [price, setPrice] = useState<number>(FALLBACK_SETTINGS.price_per_release);
  const [balance, setBalance] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [paid, setPaid] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!releaseId) {
      navigate("/app/release/create/step1", { replace: true });
      return;
    }
    const id = releaseId;
    let cancelled = false;
    Promise.all([getRelease(id), getPublicSettings(), getWallet()])
      .then(([releaseData, settings, wallet]) => {
        if (cancelled) return;
        setRelease(releaseData);
        if (typeof settings.price_per_release === "number") {
          setPrice(settings.price_per_release);
        }
        setBalance(Number(wallet.balance));
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof ApiError ? err.message : "Не удалось загрузить данные",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [releaseId, navigate]);

  async function handlePay() {
    if (busy || !releaseId) return;
    setBusy(true);
    setError(null);
    try {
      await chargeWallet({
        amount: price,
        description: release ? `Оплата релиза «${release.title}»` : "Оплата релиза",
        release_id: releaseId,
      });
      if (release?.status === "draft" || release?.status === "rejected") {
        await submitRelease(releaseId);
      }
      setPaid(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось оплатить релиз");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <section className={styles.page}>
        <div className={styles.loading}>
          <Skeleton width="40%" height={18} />
          <Skeleton height={180} />
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className={styles.page}>
        <div className={formStyles.error}>{error}</div>
        <Link to="/app/releases" className={styles.toLibrary}>
          Вернуться в библиотеку
        </Link>
      </section>
    );
  }

  if (paid) {
    return (
      <section className={styles.page}>
        <motion.div
          className={styles.success}
          variants={staggerContainer}
          initial="hidden"
          animate="show"
        >
          <motion.div variants={fadeItem} className={styles.successIcon}>
            <CheckCircle2 size={72} strokeWidth={1.6} />
          </motion.div>
          <motion.h1 variants={fadeItem} className={styles.successTitle}>
            Релиз отправлен на рассмотрение!
          </motion.h1>
          <motion.p variants={fadeItem} className={styles.successText}>
            Ваш релиз успешно отправлен на модерацию. Мы проверим его в течение
            24-48 часов.
          </motion.p>
          <motion.div variants={fadeItem}>
            <Link to="/app/releases" className={styles.successButton}>
              Вернуться в библиотеку
            </Link>
          </motion.div>
        </motion.div>
      </section>
    );
  }

  const hasEnough = balance !== null && balance >= price;

  return (
    <section className={styles.page}>
      <div className={styles.top}>
        <h1 className={styles.title}>Оплата</h1>
        {release && <p className={styles.releaseName}>{release.title}</p>}
      </div>

      <motion.div
        className={styles.card}
        variants={staggerContainer}
        initial="hidden"
        animate="show"
      >
        <motion.div variants={fadeItem} className={styles.cardIcon}>
          <CreditCard size={32} strokeWidth={1.6} />
        </motion.div>
        <motion.p variants={fadeItem} className={styles.info}>
          Для отправки релиза на модерацию необходимо оплатить
        </motion.p>
        <motion.div variants={fadeItem} className={styles.priceRow}>
          <span className={styles.priceLabel}>Стоимость</span>
          <span className={styles.price}>{formatRubles(price)}</span>
        </motion.div>

        <motion.div variants={fadeItem} className={styles.balanceRow}>
          <Wallet2 size={16} />
          <span className={styles.balanceLabel}>Баланс кошелька</span>
          <span className={styles.balanceValue}>
            {balance === null ? "—" : formatRubles(balance)}
          </span>
        </motion.div>

        {!hasEnough && (
          <motion.div variants={fadeItem} className={styles.insufficient}>
            <Sparkles size={14} />
            Недостаточно средств на кошельке
          </motion.div>
        )}

        <motion.div variants={fadeItem}>
          {hasEnough ? (
            <button type="button" className={styles.payButton} onClick={handlePay} disabled={busy}>
              {busy ? "Оплачиваем…" : "Оплатить"}
            </button>
          ) : (
            <Link to="/app/wallet" className={styles.topUpButton}>
              <Wallet2 size={16} />
              Пополнить кошелёк
            </Link>
          )}
        </motion.div>
      </motion.div>
    </section>
  );
}