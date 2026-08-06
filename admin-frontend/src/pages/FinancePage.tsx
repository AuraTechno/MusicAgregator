import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";

import {
  createTransaction,
  getUserReleases,
  getUserTransactions,
  getTransactions,
  getUsersWithBalance,
  TX_TYPE_LABELS,
  type ReleaseBrief,
  type TransactionListItem,
  type UserBalance,
  type UserTransaction,
} from "../api/admin";
import { ApiError } from "../api/client";
import { Modal } from "../components/Modal";
import { Skeleton } from "../components/Skeleton";
import { WalletIcon } from "../components/icons";
import styles from "./FinancePage.module.css";

type Tab = "balances" | "accrual" | "history";

const TABS: { value: Tab; label: string }[] = [
  { value: "balances", label: "💰 Балансы" },
  { value: "accrual", label: "Начисление роялти" },
  { value: "history", label: "История транзакций" },
];

function formatDate(value: string): string {
  const d = new Date(value);
  return `${d.toLocaleDateString("ru-RU")} ${d.toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
  })}`;
}

function formatMoney(value: number): string {
  return `${value.toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`;
}

function Amount({ value }: { value: number }) {
  return (
    <span className={value >= 0 ? styles.positiveAmount : styles.negativeAmount}>
      <span className={styles.amountIcon}>💰</span>
      {value >= 0 ? "+" : "−"}
      {formatMoney(Math.abs(value))}
    </span>
  );
}

export function FinancePage() {
  const [tab, setTab] = useState<Tab>("balances");

  // Балансы
  const [balances, setBalances] = useState<UserBalance[]>([]);
  const [balancesLoading, setBalancesLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Модалка истории
  const [historyUser, setHistoryUser] = useState<UserBalance | null>(null);
  const [history, setHistory] = useState<UserTransaction[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Начисление
  const [accrualUser, setAccrualUser] = useState("");
  const [accrualRelease, setAccrualRelease] = useState("");
  const [accrualReleases, setAccrualReleases] = useState<ReleaseBrief[]>([]);
  const [accrualAmount, setAccrualAmount] = useState("");
  const [accrualComment, setAccrualComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // История всех транзакций
  const [txList, setTxList] = useState<TransactionListItem[]>([]);
  const [historyLoadingList, setHistoryLoadingList] = useState(false);
  const [filterUser, setFilterUser] = useState("");
  const [filterFrom, setFilterFrom] = useState("");
  const [filterTo, setFilterTo] = useState("");

  const [toast, setToast] = useState<string | null>(null);

  const loadBalances = useCallback(async () => {
    try {
      setError(null);
      setBalances(await getUsersWithBalance());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось загрузить балансы");
    } finally {
      setBalancesLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBalances();
  }, [loadBalances]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  async function openHistory(user: UserBalance) {
    setHistoryUser(user);
    setHistory([]);
    setHistoryLoading(true);
    try {
      setHistory(await getUserTransactions(user.id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось загрузить историю");
    } finally {
      setHistoryLoading(false);
    }
  }

  async function onUserChange(userId: string) {
    setAccrualUser(userId);
    setAccrualRelease("");
    setAccrualReleases([]);
    if (!userId) return;
    try {
      setAccrualReleases(await getUserReleases(userId));
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Не удалось загрузить релизы");
    }
  }

  async function handleAccrual(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    const amount = Number(accrualAmount);
    if (!accrualUser || !Number.isFinite(amount) || amount <= 0) {
      setFormError("Укажите пользователя и сумму больше нуля");
      return;
    }
    setSubmitting(true);
    try {
      await createTransaction({
        user_id: accrualUser,
        release_id: accrualRelease || null,
        amount,
        description: accrualComment.trim() || null,
      });
      setToast("Успешно начислено!");
      setAccrualRelease("");
      setAccrualAmount("");
      setAccrualComment("");
      setAccrualReleases([]);
      await loadBalances();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Не удалось начислить");
    } finally {
      setSubmitting(false);
    }
  }

  const loadHistoryTab = useCallback(async () => {
    setHistoryLoadingList(true);
    setError(null);
    try {
      setTxList(
        await getTransactions({
          user_id: filterUser || undefined,
          date_from: filterFrom || undefined,
          date_to: filterTo || undefined,
        }),
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось загрузить транзакции");
    } finally {
      setHistoryLoadingList(false);
    }
  }, [filterUser, filterFrom, filterTo]);

  useEffect(() => {
    if (tab === "history") loadHistoryTab();
  }, [tab, loadHistoryTab]);

  const balanceTotal = useMemo(
    () => balances.reduce((sum, u) => sum + u.balance, 0),
    [balances],
  );

  return (
    <div>
      <h1 className={styles.pageTitle}>Финансы</h1>
      <p className={styles.pageSubtitle}>Балансы пользователей и начисление роялти</p>

      <div className={styles.tabs} role="tablist">
        {TABS.map((t) => (
          <button
            key={t.value}
            type="button"
            role="tab"
            aria-selected={tab === t.value}
            className={tab === t.value ? `${styles.tab} ${styles.tabActive}` : styles.tab}
            onClick={() => setTab(t.value)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && <div className={styles.error}>{error}</div>}

      {tab === "balances" && (
        <section>
          <div className={styles.balanceBar}>
            <div className={styles.balanceBarItem}>
              <span className={styles.balanceBarLabel}>Всего балансов</span>
              <span className={styles.balanceBarValue}>
                {balancesLoading ? "…" : formatMoney(balanceTotal)}
              </span>
            </div>
          </div>

          {balancesLoading ? (
            <div className={styles.skeletonTable}>
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className={styles.skeletonRow}>
                  <Skeleton width="32%" height={15} />
                  <Skeleton width="42%" height={15} />
                  <Skeleton width="18%" height={15} />
                  <Skeleton width="50%" height={15} />
                </div>
              ))}
            </div>
          ) : balances.length === 0 ? (
            <div className={styles.empty}>Пользователей пока нет.</div>
          ) : (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Имя артиста</th>
                  <th>Email</th>
                  <th>Баланс</th>
                  <th>Последняя операция</th>
                </tr>
              </thead>
              <tbody>
                {balances.map((user) => (
                  <tr key={user.id} className={styles.clickableRow} onClick={() => openHistory(user)}>
                    <td className={styles.cellStrong}>{user.artist_name}</td>
                    <td>{user.email}</td>
                    <td>
                      <Amount value={user.balance} />
                    </td>
                    <td className={styles.muted}>
                      {user.last_transaction
                        ? `${user.last_transaction.description ?? "Операция"} · ${formatDate(user.last_transaction.created_at)}`
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}

      {tab === "accrual" && (
        <section>
          <form className={styles.card} onSubmit={handleAccrual}>
            <h2 className={styles.cardTitle}>Начисление роялти</h2>

            <label className={styles.field}>
              <span className={styles.label}>Пользователь</span>
              <select
                className={styles.select}
                value={accrualUser}
                onChange={(event) => onUserChange(event.target.value)}
                required
              >
                <option value="" disabled>
                  Выберите артиста
                </option>
                {balances.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.artist_name} ({user.email})
                  </option>
                ))}
              </select>
            </label>

            <label className={styles.field}>
              <span className={styles.label}>Релиз</span>
              <select
                className={styles.select}
                value={accrualRelease}
                onChange={(event) => setAccrualRelease(event.target.value)}
                disabled={!accrualUser}
              >
                <option value="" disabled>
                  {accrualUser ? "Выберите опубликованный релиз" : "Сначала выберите артиста"}
                </option>
                {accrualReleases.map((release) => (
                  <option key={release.id} value={release.id}>
                    {release.title}
                  </option>
                ))}
              </select>
            </label>

            <label className={styles.field}>
              <span className={styles.label}>Сумма ($)</span>
              <div className={styles.amountWrap}>
                <span className={styles.amountPrefix}>💰</span>
                <input
                  className={styles.input}
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={accrualAmount}
                  onChange={(event) => setAccrualAmount(event.target.value)}
                  placeholder="100.00"
                  required
                />
              </div>
            </label>

            <label className={styles.field}>
              <span className={styles.label}>Описание</span>
              <textarea
                className={styles.textarea}
                rows={3}
                value={accrualComment}
                onChange={(event) => setAccrualComment(event.target.value)}
                placeholder="Например: роялти за стриминг за июль"
              />
            </label>

            {formError && <div className={styles.error}>{formError}</div>}

            <button type="submit" className={styles.accrualButton} disabled={submitting}>
              <WalletIcon size={16} />
              {submitting ? "Начисляем…" : "Начислить"}
            </button>
          </form>
        </section>
      )}

      {tab === "history" && (
        <section>
          <div className={styles.filters}>
            <select
              className={styles.filterSelect}
              value={filterUser}
              onChange={(event) => setFilterUser(event.target.value)}
            >
              <option value="">Все пользователи</option>
              {balances.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.artist_name}
                </option>
              ))}
            </select>
            <input
              className={styles.filterSelect}
              type="date"
              value={filterFrom}
              onChange={(event) => setFilterFrom(event.target.value)}
              title="Дата с"
            />
            <input
              className={styles.filterSelect}
              type="date"
              value={filterTo}
              onChange={(event) => setFilterTo(event.target.value)}
              title="Дата по"
            />
          </div>

          {historyLoadingList ? (
            <div className={styles.empty}>Загрузка…</div>
          ) : txList.length === 0 ? (
            <div className={styles.empty}>Транзакций по заданным фильтрам нет.</div>
          ) : (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Дата</th>
                  <th>Пользователь</th>
                  <th>Релиз</th>
                  <th>Сумма</th>
                  <th>Тип</th>
                  <th>Описание</th>
                  <th>Кто создал</th>
                </tr>
              </thead>
              <tbody>
                {txList.map((tx) => (
                  <tr key={tx.id}>
                    <td className={styles.muted}>{formatDate(tx.created_at)}</td>
                    <td className={styles.cellStrong}>{tx.user.artist_name}</td>
                    <td>{tx.release_title ?? "—"}</td>
                    <td>
                      <Amount value={tx.amount} />
                    </td>
                    <td>
                      <span className={styles.typePill}>{TX_TYPE_LABELS[tx.tx_type] ?? tx.tx_type}</span>
                    </td>
                    <td className={styles.muted}>{tx.description ?? "—"}</td>
                    <td className={styles.muted}>{tx.created_by?.email ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}

      <Modal
        open={historyUser !== null}
        onClose={() => setHistoryUser(null)}
        title={`История · ${historyUser?.artist_name ?? ""}`}
        wide
      >
        {historyLoading ? (
          <div className={styles.modalLoading}>Загрузка истории…</div>
        ) : history.length === 0 ? (
          <div className={styles.empty}>У пользователя ещё нет транзакций</div>
        ) : (
          <ul className={styles.historyList}>
            {history.map((tx) => (
              <li key={tx.id} className={styles.historyItem}>
                <div className={styles.historyMain}>
                  <span className={styles.historyTitle}>
                    {tx.release_title ?? TX_TYPE_LABELS[tx.tx_type] ?? tx.tx_type}
                  </span>
                  <span className={styles.historyMeta}>
                    {TX_TYPE_LABELS[tx.tx_type] ?? tx.tx_type} · {formatDate(tx.created_at)}
                  </span>
                  {tx.description && <span className={styles.historyDesc}>{tx.description}</span>}
                </div>
                <Amount value={tx.amount} />
              </li>
            ))}
          </ul>
        )}
      </Modal>

      {toast && (
        <div className={styles.toast}>
          <WalletIcon size={18} />
          {toast}
        </div>
      )}
    </div>
  );
}