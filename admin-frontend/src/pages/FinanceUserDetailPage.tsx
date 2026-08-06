import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowDownCircle,
  ArrowLeft,
  ArrowUpCircle,
  Calendar,
  Eye,
  Mail,
  User as UserIcon,
  X,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import {
  createFinanceTransaction,
  getFinanceTransaction,
  getFinanceUserDetail,
  getFinanceUserTransactions,
  type AdminFinanceTransaction,
  type AdminFinanceUserDetail,
} from "../api/admin";
import { ApiError } from "../api/client";
import { fadeItem, staggerContainer } from "../lib/motion";
import { Skeleton } from "../components/Skeleton";
import styles from "./FinanceUserDetailPage.module.css";

type ModalKind = "deposit" | "withdrawal";

function formatRubles(value: number): string {
  return new Intl.NumberFormat("ru-RU", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatMoney(value: number): string {
  return `${value >= 0 ? "+" : ""}${formatRubles(value)} ₽`;
}

function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("ru-RU");
}

function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  return `${d.toLocaleDateString("ru-RU")} ${d.toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
  })}`;
}

const TYPE_LABELS: Record<string, string> = {
  deposit: "Пополнение",
  withdrawal: "Списание",
  release_payment: "Оплата релиза",
  refund: "Возврат",
  admin_adjustment: "Корректировка",
};

function fullNameOf(user: {
  first_name?: string | null;
  last_name?: string | null;
  middle_name?: string | null;
} | null): string {
  if (!user) return "—";
  return [user.last_name, user.first_name, user.middle_name]
    .filter(Boolean)
    .join(" ")
    .trim() || "—";
}

function AmountModal({
  kind,
  onClose,
  onSubmit,
  error,
  busy,
}: {
  kind: ModalKind;
  onClose: () => void;
  onSubmit: (amount: number, description: string) => void;
  error: string | null;
  busy: boolean;
}) {
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const isDeposit = kind === "deposit";
  const amountNum = Number(amount.replace(",", "."));
  const valid = amountNum > 0 && description.trim().length > 0;

  return (
    <motion.div
      className={styles.overlay}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      onMouseDown={onClose}
    >
      <motion.div
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        initial={{ opacity: 0, scale: 0.9, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 6 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className={styles.modalHeader}>
          <h3 className={styles.modalTitle}>
            {isDeposit ? "Начисление средств" : "Списание средств"}
          </h3>
          <button className={styles.modalClose} onClick={onClose} aria-label="Закрыть">
            <X size={18} />
          </button>
        </div>

        {error && <div className={styles.formError}>{error}</div>}

        <label className={styles.fieldLabel}>Сумма</label>
        <input
          className={styles.input}
          type="number"
          min="0"
          step="0.01"
          placeholder="0.00"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          autoFocus
        />

        <label className={styles.fieldLabel}>Комментарий</label>
        <textarea
          className={styles.textarea}
          placeholder={isDeposit ? "Например: «За релиз \"Название\"»" : "Например: «Штраф за нарушение»"}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
        />

        <p className={styles.modalHint}>
          {isDeposit
            ? "Средства будут зачислены на баланс пользователя"
            : "Средства будут списаны с баланса пользователя"}
        </p>

        <button
          type="button"
          className={isDeposit ? styles.submitDeposit : styles.submitWithdrawal}
          disabled={busy || !valid}
          onClick={() => onSubmit(amountNum, description.trim())}
        >
          {busy ? "Сохранение…" : isDeposit ? "Начислить" : "Списать"}
        </button>
      </motion.div>
    </motion.div>
  );
}

function TransactionModal({
  txn,
  onClose,
}: {
  txn: AdminFinanceTransaction | null;
  onClose: () => void;
}) {
  return (
    <AnimatePresence>
      {txn && (
        <motion.div
          className={styles.overlay}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onMouseDown={onClose}
        >
          <motion.div
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, scale: 0.9, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 6 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>Детали транзакции</h3>
              <button className={styles.modalClose} onClick={onClose} aria-label="Закрыть">
                <X size={18} />
              </button>
            </div>

            <div className={styles.txnAmount}>
              <span className={txn.amount >= 0 ? styles.amountPos : styles.amountNeg}>
                {formatMoney(txn.amount)}
              </span>
            </div>

            <dl className={styles.detailList}>
              <div className={styles.detailRow}>
                <dt>Номер транзакции</dt>
                <dd className={styles.mono}>{txn.transaction_number}</dd>
              </div>
              <div className={styles.detailRow}>
                <dt>Дата и время</dt>
                <dd>{formatDateTime(txn.created_at)}</dd>
              </div>
              <div className={styles.detailRow}>
                <dt>Тип транзакции</dt>
                <dd>{TYPE_LABELS[txn.type] ?? txn.type}</dd>
              </div>
              <div className={styles.detailRow}>
                <dt>Комментарий</dt>
                <dd>{txn.description || "—"}</dd>
              </div>
              <div className={styles.detailRow}>
                <dt>Кто создал</dt>
                <dd>
                  {txn.created_by
                    ? txn.created_by.full_name || txn.created_by.email
                    : "Система"}
                </dd>
              </div>
              <div className={styles.detailRow}>
                <dt>Статус</dt>
                <dd>
                  <span className={styles.statusOk}>Выполнена</span>
                </dd>
              </div>
            </dl>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function FinanceUserDetailPage() {
  const { id = "" } = useParams<{ id: string }>();

  const [user, setUser] = useState<AdminFinanceUserDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [transactions, setTransactions] = useState<AdminFinanceTransaction[]>([]);
  const [total, setTotal] = useState(0);
  const [txPage, setTxPage] = useState(1);
  const [txLoading, setTxLoading] = useState(true);
  const pageSize = 20;

  const [modal, setModal] = useState<ModalKind | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [viewTxn, setViewTxn] = useState<AdminFinanceTransaction | null>(null);
  const [txnLoading, setTxnLoading] = useState(false);

  const [toast, setToast] = useState<string | null>(null);

  const loadUser = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getFinanceUserDetail(id);
      setUser(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось загрузить пользователя");
    } finally {
      setLoading(false);
    }
  }, [id]);

  const loadTransactions = useCallback(async () => {
    try {
      setTxLoading(true);
      setError(null);
      const data = await getFinanceUserTransactions(id, txPage, pageSize);
      setTransactions(data.items);
      setTotal(data.total);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось загрузить историю транзакций");
    } finally {
      setTxLoading(false);
    }
  }, [id, txPage]);

  useEffect(() => {
    void loadUser();
  }, [loadUser]);

  useEffect(() => {
    void loadTransactions();
  }, [loadTransactions]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  async function submitAmount(amount: number, description: string) {
    if (!modal) return;
    setSaving(true);
    setFormError(null);
    try {
      await createFinanceTransaction({
        user_id: id,
        type: modal,
        amount,
        description,
      });
      setToast(
        modal === "deposit"
          ? `Начислено ${formatRubles(amount)} ₽`
          : `Списано ${formatRubles(amount)} ₽`,
      );
      setModal(null);
      await Promise.all([loadUser(), loadTransactions()]);
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Не удалось выполнить операцию");
    } finally {
      setSaving(false);
    }
  }

  async function openTxn(txnId: string) {
    setTxnLoading(true);
    try {
      const detail = await getFinanceTransaction(txnId);
      setViewTxn(detail);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось загрузить транзакцию");
    } finally {
      setTxnLoading(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className={styles.page}>
      <Link to="/admin/finance/users" className={styles.backLink}>
        <ArrowLeft size={16} />
        К списку пользователей
      </Link>

      {error && <div className={styles.error}>{error}</div>}

      {loading ? (
        <div className={styles.loading}>
          <Skeleton height={140} radius={12} />
          <Skeleton height={120} radius={12} />
          <Skeleton height={220} radius={12} />
        </div>
      ) : user ? (
        <>
          <div className={styles.header}>
            <div className={styles.headerName}>
              <span className={styles.avatar}>
                {(user.first_name?.[0] ?? "?").toUpperCase()}
              </span>
              <div>
                <h1 className={styles.title}>{fullNameOf(user)}</h1>
                <p className={styles.headerEmail}>{user.email}</p>
              </div>
            </div>
            <div className={styles.balanceBox}>
              <span className={styles.balanceLabel}>Текущий баланс</span>
              <span className={styles.balanceValue}>
                {formatRubles(user.balance)} ₽
              </span>
            </div>
          </div>

          <div className={styles.infoCard}>
            <div className={styles.infoRow}>
              <UserIcon size={15} />
              <span className={styles.infoLabel}>ФИО</span>
              <span className={styles.infoValue}>{fullNameOf(user)}</span>
            </div>
            <div className={styles.infoRow}>
              <Mail size={15} />
              <span className={styles.infoLabel}>Email</span>
              <span className={styles.infoValue}>{user.email}</span>
            </div>
            <div className={styles.infoRow}>
              <Calendar size={15} />
              <span className={styles.infoLabel}>Дата рождения</span>
              <span className={styles.infoValue}>{formatDate(user.birth_date)}</span>
            </div>
            <div className={styles.infoRow}>
              <Calendar size={15} />
              <span className={styles.infoLabel}>Дата регистрации</span>
              <span className={styles.infoValue}>{formatDate(user.created_at)}</span>
            </div>
          </div>

          <div className={styles.actionsCard}>
            <h3 className={styles.sectionTitle}>Управление балансом</h3>
            <div className={styles.actionsRow}>
              <button
                type="button"
                className={styles.btnDeposit}
                onClick={() => {
                  setFormError(null);
                  setModal("deposit");
                }}
              >
                <ArrowUpCircle size={18} />
                Начислить
              </button>
              <button
                type="button"
                className={styles.btnWithdraw}
                onClick={() => {
                  setFormError(null);
                  setModal("withdrawal");
                }}
              >
                <ArrowDownCircle size={18} />
                Списать
              </button>
            </div>
          </div>

          <div className={styles.historyCard}>
            <h3 className={styles.sectionTitle}>История транзакций</h3>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Номер транзакции</th>
                    <th>Дата</th>
                    <th className={styles.numCol}>Сумма</th>
                    <th>Тип</th>
                    <th>Комментарий</th>
                    <th>Кто создал</th>
                    <th className={styles.actionsCol}></th>
                  </tr>
                </thead>
                <motion.tbody variants={staggerContainer} initial="hidden" animate="show">
                  {txLoading && (
                    <tr>
                      <td colSpan={7}>
                        <Skeleton height={140} radius={8} />
                      </td>
                    </tr>
                  )}
                  {!txLoading && transactions.length === 0 && (
                    <tr>
                      <td colSpan={7} className={styles.empty}>
                        Транзакции не найдены
                      </td>
                    </tr>
                  )}
                  {!txLoading &&
                    transactions.map((txn, i) => (
                      <motion.tr
                        key={txn.id}
                        variants={fadeItem}
                        className={[styles.row, i % 2 === 1 ? styles.rowAlt : ""].join(" ")}
                        onClick={() => void openTxn(txn.id)}
                        title="Открыть детали"
                      >
                        <td className={styles.mono}>{txn.transaction_number}</td>
                        <td>{formatDateTime(txn.created_at)}</td>
                        <td className={styles.numCol}>
                          <span
                            className={txn.amount >= 0 ? styles.amountPos : styles.amountNeg}
                          >
                            {formatMoney(txn.amount)}
                          </span>
                        </td>
                        <td>{TYPE_LABELS[txn.type] ?? txn.type}</td>
                        <td className={styles.commentCell} title={txn.description ?? ""}>
                          {txn.description || "—"}
                        </td>
                        <td>
                          {txn.created_by
                            ? txn.created_by.full_name || txn.created_by.email
                            : "Система"}
                        </td>
                        <td className={styles.actionsCol}>
                          <Eye size={15} className={styles.rowEye} />
                        </td>
                      </motion.tr>
                    ))}
                </motion.tbody>
              </table>
            </div>

            <div className={styles.pagination}>
              <button
                className={styles.pageBtn}
                disabled={txPage <= 1}
                onClick={() => setTxPage(txPage - 1)}
              >
                ← Назад
              </button>
              <span className={styles.pageInfo}>
                Страница {txPage} из {totalPages} · всего {total}
              </span>
              <button
                className={styles.pageBtn}
                disabled={txPage >= totalPages}
                onClick={() => setTxPage(txPage + 1)}
              >
                Вперёд →
              </button>
            </div>
          </div>
        </>
      ) : null}

      <AnimatePresence>
        {modal && (
          <AmountModal
            kind={modal}
            onClose={() => setModal(null)}
            onSubmit={(a, d) => void submitAmount(a, d)}
            error={formError}
            busy={saving}
          />
        )}
      </AnimatePresence>

      <TransactionModal
        txn={viewTxn}
        onClose={() => setViewTxn(null)}
      />

      {txnLoading && <div className={styles.modalLoadingOverlay} />}

      {toast && <div className={styles.toast}>{toast}</div>}
    </div>
  );
}