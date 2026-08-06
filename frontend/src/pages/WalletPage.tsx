import { AnimatePresence, motion } from "framer-motion";
import { ArrowDownToLine, ArrowUpFromLine, Headset, Wallet2, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { getWallet, getWalletTransactions, type WalletTransaction } from "../api/wallet";
import { ApiError } from "../api/client";
import { Skeleton } from "../components/ui/Skeleton";
import { fadeItem, staggerContainer } from "../lib/motion";
import styles from "./WalletPage.module.css";

function formatRubles(value: number): string {
  return `${value.toLocaleString("ru-RU")} ₽`;
}

const PAGE_SIZE = 10;

const TYPE_LABELS: Record<string, string> = {
  deposit: "Пополнение",
  withdrawal: "Вывод",
  release_payment: "Оплата релиза",
  refund: "Возврат",
  admin_adjustment: "Корректировка",
};

const STATUS_LABELS: Record<string, string> = {
  pending: "В обработке",
  completed: "Выполнено",
  failed: "Ошибка",
  cancelled: "Отменено",
};

function formatDateTime(value: string): string {
  const d = new Date(value);
  return `${d.toLocaleDateString("ru-RU")} ${d.toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
  })}`;
}

export function WalletPage() {
  const [balance, setBalance] = useState<number | null>(null);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [depositOpen, setDepositOpen] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);

  const loadBalance = useCallback(() => {
    getWallet()
      .then((wallet) => setBalance(Number(wallet.balance)))
      .catch(() => {
        /* ошибка показывается общим состоянием */
      });
  }, []);

  const loadTransactions = useCallback(() => {
    setLoading(true);
    getWalletTransactions(page, PAGE_SIZE)
      .then((data) => {
        setTransactions(data.items);
        setTotal(data.total);
      })
      .catch((err: unknown) => {
        setError(err instanceof ApiError ? err.message : "Не удалось загрузить историю");
      })
      .finally(() => setLoading(false));
  }, [page]);

  useEffect(() => {
    loadBalance();
  }, [loadBalance]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <section className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Кошелёк</h1>
          <p className={styles.subtitle}>Баланс и история операций</p>
        </div>
      </div>

      <motion.div
        className={styles.balanceCard}
        variants={staggerContainer}
        initial="hidden"
        animate="show"
      >
        <motion.div variants={fadeItem} className={styles.balanceIcon}>
          <Wallet2 size={28} />
        </motion.div>
        <motion.div variants={fadeItem} className={styles.balanceBlock}>
          {balance === null ? (
            <Skeleton width={180} height={44} />
          ) : (
            <div className={styles.balanceValue}>{formatRubles(balance)}</div>
          )}
          <div className={styles.balanceLabel}>Доступный баланс</div>
        </motion.div>

        <motion.div variants={fadeItem} className={styles.actions}>
          <button
            type="button"
            className={styles.depositButton}
            onClick={() => setDepositOpen(true)}
          >
            <ArrowDownToLine size={18} />
            Пополнить
          </button>
          <div className={styles.withdrawWrap}>
            <button
              type="button"
              className={styles.withdrawButton}
              onClick={() => setWithdrawOpen(true)}
            >
              <ArrowUpFromLine size={18} />
              Вывести
            </button>
            <span className={styles.withdrawHint}>Вывод от 1000 рублей</span>
          </div>
        </motion.div>
      </motion.div>

      <div className={styles.history}>
        <div className={styles.historyHeader}>
          <h2 className={styles.historyTitle}>История операций</h2>
          {!loading && total > 0 && (
            <span className={styles.historyCount}>{total}</span>
          )}
        </div>

        {error && <div className={styles.error}>{error}</div>}

        {loading ? (
          <div className={styles.skeletonList}>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} height={64} radius={12} />
            ))}
          </div>
        ) : transactions.length === 0 ? (
          <p className={styles.empty}>Операций пока нет</p>
        ) : (
          <ul className={styles.txList}>
            {transactions.map((tx) => (
              <li key={tx.id} className={styles.tx}>
                <div className={styles.txInfo}>
                  <span className={styles.txTitle}>
                    {TYPE_LABELS[tx.type] ?? tx.type}
                  </span>
                  <span className={styles.txMeta}>
                    {tx.transaction_number} · {formatDateTime(tx.created_at)}
                    {tx.description ? ` · ${tx.description}` : ""}
                  </span>
                </div>
                <div className={styles.txRight}>
                  <span
                    className={[
                      styles.txAmount,
                      tx.amount >= 0 ? styles.positive : styles.negative,
                    ].join(" ")}
                  >
                    {tx.amount > 0 ? "+" : ""}
                    {formatRubles(Number(tx.amount))}
                  </span>
                  <span className={styles.txStatus}>
                    {STATUS_LABELS[tx.status] ?? tx.status}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}

        {pageCount > 1 && (
          <div className={styles.pagination}>
            <button
              type="button"
              className={styles.pageBtn}
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              ← Назад
            </button>
            <span className={styles.pageInfo}>
              {page} / {pageCount}
            </span>
            <button
              type="button"
              className={styles.pageBtn}
              disabled={page >= pageCount}
              onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
            >
              Вперёд →
            </button>
          </div>
        )}
      </div>

      <AnimatePresence>
        {depositOpen && (
          <motion.div
            className={styles.overlay}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={() => setDepositOpen(false)}
          >
            <motion.div
              className={styles.modal}
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
              onMouseDown={(event) => event.stopPropagation()}
              role="dialog"
              aria-modal="true"
            >
              <div className={styles.modalHeader}>
                <h3 className={styles.modalTitle}>Пополнение</h3>
                <button
                  type="button"
                  className={styles.modalClose}
                  onClick={() => setDepositOpen(false)}
                  aria-label="Закрыть"
                >
                  <X size={18} />
                </button>
              </div>
              <div className={styles.modalBody}>
                <div className={styles.modalIcon}>
                  <ArrowDownToLine size={26} />
                </div>
                <p className={styles.modalText}>Пополнение кошелька в разработке</p>
                <p className={styles.modalSubtext}>
                  Обратитесь к администратору или в поддержку для пополнения
                </p>
              </div>
              <div className={styles.modalFooter}>
                <Link to="/app/support" className={styles.supportButton}>
                  <Headset size={16} />
                  Написать в поддержку
                </Link>
                <button
                  type="button"
                  className={styles.modalCancel}
                  onClick={() => setDepositOpen(false)}
                >
                  Закрыть
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {withdrawOpen && (
          <motion.div
            className={styles.overlay}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={() => setWithdrawOpen(false)}
          >
            <motion.div
              className={styles.modal}
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
              onMouseDown={(event) => event.stopPropagation()}
              role="dialog"
              aria-modal="true"
            >
              <div className={styles.modalHeader}>
                <h3 className={styles.modalTitle}>Вывод средств</h3>
                <button
                  type="button"
                  className={styles.modalClose}
                  onClick={() => setWithdrawOpen(false)}
                  aria-label="Закрыть"
                >
                  <X size={18} />
                </button>
              </div>
              <div className={styles.modalBody}>
                <div className={styles.modalIcon}>
                  <ArrowUpFromLine size={26} />
                </div>
                <p className={styles.modalText}>Вывод средств в разработке</p>
                <p className={styles.modalSubtext}>
                  Минимальная сумма вывода: 1000 ₽
                </p>
              </div>
              <div className={styles.modalFooter}>
                <button
                  type="button"
                  className={styles.modalCancel}
                  onClick={() => setWithdrawOpen(false)}
                >
                  Закрыть
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}