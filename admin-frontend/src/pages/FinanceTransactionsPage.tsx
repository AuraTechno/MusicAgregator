import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpDown,
  Download,
  Eye,
  Search,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import {
  FINANCE_TX_STATUS_LABELS,
  FINANCE_TX_TYPE_LABELS,
  getFinanceTransaction,
  listFinanceTransactions,
  type AdminFinanceTransaction,
} from "../api/admin";
import { ApiError } from "../api/client";
import { fadeItem, staggerContainer } from "../lib/motion";
import { Skeleton } from "../components/Skeleton";
import styles from "./FinanceTransactionsPage.module.css";

const TYPE_OPTIONS: { value: string; label: string }[] = [
  { value: "", label: "Все типы" },
  { value: "deposit", label: "Пополнение" },
  { value: "withdrawal", label: "Списание" },
  { value: "release_payment", label: "Оплата релиза" },
  { value: "refund", label: "Возврат" },
  { value: "admin_adjustment", label: "Корректировка" },
];

function formatRubles(value: number): string {
  return new Intl.NumberFormat("ru-RU", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatMoney(value: number): string {
  return `${value >= 0 ? "+" : ""}${formatRubles(value)} ₽`;
}

function formatDateTime(value: string): string {
  const d = new Date(value);
  return `${d.toLocaleDateString("ru-RU")} ${d.toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  })}`;
}

function toCsvUpload(text: string): void {
  const blob = new Blob(["\uFEFF" + text], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `transactions_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function TransactionDetailModal({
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
                <dt>Пользователь</dt>
                <dd>
                  <Link
                    to={`/admin/finance/users/${txn.user?.id}`}
                    onClick={onClose}
                    className={styles.userLink}
                  >
                    {txn.user?.full_name || "—"}
                    {txn.user?.email ? ` (${txn.user.email})` : ""}
                  </Link>
                </dd>
              </div>
              <div className={styles.detailRow}>
                <dt>Сумма</dt>
                <dd className={txn.amount >= 0 ? styles.amountPos : styles.amountNeg}>
                  {formatMoney(txn.amount)}
                </dd>
              </div>
              <div className={styles.detailRow}>
                <dt>Тип транзакции</dt>
                <dd>{FINANCE_TX_TYPE_LABELS[txn.type] ?? txn.type}</dd>
              </div>
              <div className={styles.detailRow}>
                <dt>Комментарий</dt>
                <dd className={styles.commentFull}>{txn.description || "—"}</dd>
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
                  <span className={styles.statusOk}>
                    {FINANCE_TX_STATUS_LABELS[txn.status] ?? txn.status}
                  </span>
                </dd>
              </div>
              <div className={styles.detailRow}>
                <dt>Связанный релиз</dt>
                <dd>
                  {txn.release ? (
                    <Link
                      to={`/admin/moderation`}
                      onClick={onClose}
                      className={styles.releaseLink}
                    >
                      {txn.release.title} — {txn.release.artist}
                    </Link>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
            </dl>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function FinanceTransactionsPage() {
  const [items, setItems] = useState<AdminFinanceTransaction[]>([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState("");
  const [txType, setTxType] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sort, setSort] = useState<"created_at" | "amount">("created_at");
  const [order, setOrder] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [viewTxnId, setViewTxnId] = useState<string | null>(null);
  const [viewTxn, setViewTxn] = useState<AdminFinanceTransaction | null>(null);
  const [txnLoading, setTxnLoading] = useState(false);
  const [txnError, setTxnError] = useState<string | null>(null);

  const searchTimer = useRef<number>();
  const pageSize = 50;

  const load = useCallback(async () => {
    window.clearTimeout(searchTimer.current);
    searchTimer.current = window.setTimeout(async () => {
      try {
        setLoading(true);
        setError(null);
        const data = await listFinanceTransactions({
          q,
          tx_type: txType || undefined,
          date_from: dateFrom || undefined,
          date_to: dateTo || undefined,
          sort,
          order,
          page,
          page_size: pageSize,
        });
        setItems(data.items);
        setTotal(data.total);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Не удалось загрузить транзакции");
      } finally {
        setLoading(false);
      }
    }, q || dateFrom || dateTo ? 300 : 0);
  }, [q, txType, dateFrom, dateTo, sort, order, page]);

  useEffect(() => {
    void load();
    return () => window.clearTimeout(searchTimer.current);
  }, [load]);

  async function openTxn(txnId: string) {
    setViewTxnId(txnId);
    setTxnLoading(true);
    setTxnError(null);
    try {
      const detail = await getFinanceTransaction(txnId);
      setViewTxn(detail);
    } catch (err) {
      setTxnError(err instanceof ApiError ? err.message : "Не удалось загрузить транзакцию");
    } finally {
      setTxnLoading(false);
    }
  }

  function closeTxn() {
    setViewTxnId(null);
    setViewTxn(null);
    setTxnError(null);
  }

  function exportCsv() {
    const sep = ";";
    const header = [
      "Номер",
      "Дата",
      "Пользователь",
      "Email",
      "Сумма",
      "Тип",
      "Статус",
      "Комментарий",
      "Кто создал",
      "Релиз",
    ].join(sep);
    const lines = items.map((t) =>
      [
        t.transaction_number,
        formatDateTime(t.created_at),
        t.user?.full_name ?? "",
        t.user?.email ?? "",
        t.amount,
        FINANCE_TX_TYPE_LABELS[t.type] ?? t.type,
        FINANCE_TX_STATUS_LABELS[t.status] ?? t.status,
        (t.description ?? "").replace(/[\r\n;]+/g, " "),
        t.created_by ? t.created_by.full_name || t.created_by.email : "",
        t.release ? t.release.title : "",
      ].join(sep),
    );
    toCsvUpload([header, ...lines].join("\n"));
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Финансы · История транзакций</h1>
          <p className={styles.subtitle}>Все операции по кошелькам пользователей.</p>
        </div>
        <button
          type="button"
          className={styles.exportBtn}
          onClick={exportCsv}
          disabled={items.length === 0}
        >
          <Download size={16} />
          Экспортировать в CSV
        </button>
      </div>

      {error && <div className={styles.error}>{error}</div>}

      <div className={styles.toolbar}>
        <div className={styles.searchWrap}>
          <Search size={16} className={styles.searchIcon} />
          <input
            className={styles.searchInput}
            type="text"
            placeholder="Поиск по номеру, имени, email…"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </div>

        <select
          className={styles.filterSelect}
          value={txType}
          onChange={(e) => {
            setTxType(e.target.value);
            setPage(1);
          }}
        >
          {TYPE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        <div className={styles.dateFilter}>
          <input
            type="date"
            className={styles.dateInput}
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              setPage(1);
            }}
            title="Дата с"
          />
          <span className={styles.dateSeparator}>—</span>
          <input
            type="date"
            className={styles.dateInput}
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value);
              setPage(1);
            }}
            title="Дата по"
          />
        </div>

        <div className={styles.sortWrap}>
          <ArrowUpDown size={14} className={styles.sortIcon} />
          <select
            className={styles.sortSelect}
            value={`${sort}:${order}`}
            onChange={(e) => {
              const [s, o] = e.target.value.split(":") as [
                "created_at" | "amount",
                "asc" | "desc",
              ];
              setSort(s);
              setOrder(o);
              setPage(1);
            }}
          >
            <option value="created_at:desc">Сначала новые</option>
            <option value="created_at:asc">Сначала старые</option>
            <option value="amount:desc">Сумма: по убыванию</option>
            <option value="amount:asc">Сумма: по возрастанию</option>
          </select>
        </div>
      </div>

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Номер</th>
              <th>Пользователь</th>
              <th className={styles.numCol}>Сумма</th>
              <th>Тип</th>
              <th>Дата</th>
              <th>Статус</th>
              <th className={styles.actionsCol}>Действия</th>
            </tr>
          </thead>
          <motion.tbody variants={staggerContainer} initial="hidden" animate="show">
            {loading && (
              <tr>
                <td colSpan={7}>
                  <Skeleton height={180} radius={8} />
                </td>
              </tr>
            )}
            {!loading && items.length === 0 && (
              <tr>
                <td colSpan={7} className={styles.empty}>
                  Транзакции не найдены
                </td>
              </tr>
            )}
            {!loading &&
              items.map((txn, i) => (
                <motion.tr
                  key={txn.id}
                  variants={fadeItem}
                  className={[styles.row, i % 2 === 1 ? styles.rowAlt : ""].join(" ")}
                  onClick={() => void openTxn(txn.id)}
                  title="Открыть детали"
                >
                  <td className={styles.mono}>{txn.transaction_number}</td>
                  <td>
                    <span className={styles.userCell}>
                      {txn.user?.full_name || "—"}
                    </span>
                    <span className={styles.userEmail}>{txn.user?.email}</span>
                  </td>
                  <td className={styles.numCol}>
                    <span className={txn.amount >= 0 ? styles.amountPos : styles.amountNeg}>
                      {formatMoney(txn.amount)}
                    </span>
                  </td>
                  <td>{FINANCE_TX_TYPE_LABELS[txn.type] ?? txn.type}</td>
                  <td>{formatDateTime(txn.created_at)}</td>
                  <td>
                    {txn.status === "completed" ? (
                      <span className={styles.statusOk}>
                        {FINANCE_TX_STATUS_LABELS[txn.status] ?? txn.status}
                      </span>
                    ) : (
                      FINANCE_TX_STATUS_LABELS[txn.status] ?? txn.status
                    )}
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
          disabled={page <= 1}
          onClick={() => setPage(page - 1)}
        >
          ← Назад
        </button>
        <span className={styles.pageInfo}>
          Страница {page} из {totalPages} · всего {total}
        </span>
        <button
          className={styles.pageBtn}
          disabled={page >= totalPages}
          onClick={() => setPage(page + 1)}
        >
          Вперёд →
        </button>
      </div>

      {txnLoading && <div className={styles.modalLoadingOverlay} />}

      {viewTxnId && !txnLoading && viewTxn && (
        <TransactionDetailModal txn={viewTxn} onClose={closeTxn} />
      )}

      {viewTxnId && txnError && (
        <div className={styles.modalErrorBox}>
          {txnError}
          <button className={styles.modalErrorClose} onClick={closeTxn}>
            <X size={14} />
            Закрыть
          </button>
        </div>
      )}
    </div>
  );
}