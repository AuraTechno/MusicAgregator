import { api } from "./client";

export interface Wallet {
  balance: number;
}

export interface WalletTransaction {
  id: string;
  transaction_number: string;
  amount: number;
  type: string;
  status: string;
  description: string | null;
  created_at: string;
}

export interface WalletTransactionsPage {
  items: WalletTransaction[];
  total: number;
  page: number;
  page_size: number;
}

export function getWallet(): Promise<Wallet> {
  return api.get<Wallet>("/wallet");
}

export function getWalletTransactions(
  page = 1,
  pageSize = 10,
): Promise<WalletTransactionsPage> {
  return api.get<WalletTransactionsPage>(
    `/wallet/transactions?page=${page}&page_size=${pageSize}`,
  );
}

export function chargeWallet(payload: {
  amount: number;
  description?: string | null;
  release_id?: string | null;
}): Promise<Wallet> {
  return api.post<Wallet>("/wallet/charge", payload);
}