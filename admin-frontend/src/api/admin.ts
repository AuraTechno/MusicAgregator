import { api } from "./client";

export interface Permission {
  code: string;
  description: string | null;
}

export interface AdminUser {
  id: string;
  email: string;
  full_name: string | null;
  role_id: string | null;
  role_name: string | null;
  is_active: boolean;
  permissions: Permission[];
  created_at: string;
}

export interface StaffUser {
  id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  middle_name: string | null;
  birth_date: string | null;
  full_name: string | null;
  position: string | null;
  is_active: boolean;
  is_superadmin: boolean;
  permissions: Permission[];
  created_at: string;
}

export interface StaffCreateResult {
  user: StaffUser;
  temporary_password: string;
}

export type ReleaseStatus = "draft" | "pending" | "moderation" | "rejected" | "released";

export interface Collaborator {
  name: string;
  share_percent: number;
}

export interface AdminRelease {
  id: string;
  title: string;
  artist: string;
  genre: string;
  release_type: string;
  cover_url: string | null;
  cover_preview_url: string | null;
  upc: string | null;
  audio_url: string | null;
  status: ReleaseStatus;
  submitted_at: string | null;
  created_at: string;
}

export interface AdminTrack {
  id: string;
  order_number: number;
  title: string;
  artist: string;
  author: string;
  composer: string;
  tiktok_hint: string | null;
  explicit: boolean;
  lyrics: string | null;
  created_at: string;
}

export interface ModerationLogEntry {
  id: string;
  from_status: string | null;
  to_status: string;
  comment: string | null;
  admin_name: string | null;
  created_at: string;
}

export interface AdminReleaseDetail extends AdminRelease {
  instrumental_rights: string;
  release_date: string | null;
  vk_link: string | null;
  yandex_music_link: string | null;
  apple_music_link: string | null;
  youtube_music_link: string | null;
  spotify_link: string | null;
  files_link: string | null;
  pitch: string | null;
  collaborators: Collaborator[];
  tracks: AdminTrack[];
  comment: string | null;
  moderation_comment: string | null;
  last_step: number;
  logs: ModerationLogEntry[];
}

export interface AdminReleaseUpdatePayload {
  status: ReleaseStatus;
  upc?: string | null;
  reason?: string | null;
  comment?: string | null;
}

export interface AdminReleaseListParams {
  status?: ReleaseStatus | null;
  search?: string;
  sort?: "submitted_desc" | "created_desc";
}

export const RELEASE_STATUS_LABELS: Record<ReleaseStatus, string> = {
  draft: "Черновик",
  pending: "На рассмотрении",
  moderation: "На модерации",
  rejected: "Отклонён",
  released: "Опубликован",
};

export interface Role {
  id: string;
  name: string;
  description: string | null;
}

export interface Transaction {
  id: string;
  amount: number;
  description: string | null;
  created_at: string;
}

export interface AdminStats {
  total_releases: number;
  pending_releases: number;
  open_tickets: number;
  total_balance: number;
  last_transactions: Transaction[];
}

export const PERMISSION = {
  MANAGE_USERS: "manage_users",
  MODERATE_RELEASES: "moderate_releases",
  MANAGE_FINANCE: "manage_finance",
  HANDLE_SUPPORT: "handle_support",
  MANAGE_STAFF: "manage_staff",
  VIEW_ANALYTICS: "view_analytics",
  MANAGE_GLOBAL_SETTINGS: "manage_global_settings",
  VIEW_ALL_USERS: "view_all_users",
  MANAGE_NOTIFICATIONS: "manage_notifications",
} as const;

export async function login(email: string, password: string): Promise<{ access_token: string; user: AdminUser }> {
  return api.post("/admin/login", { email, password });
}

export function getMe(): Promise<AdminUser> {
  return api.get("/admin/me");
}

export function getStats(): Promise<AdminStats> {
  return api.get("/admin/stats");
}

export function listRoles(): Promise<Role[]> {
  return api.get("/admin/roles");
}

export function listPermissions(): Promise<Permission[]> {
  return api.get("/admin/permissions");
}

export function listStaff(): Promise<StaffUser[]> {
  return api.get("/admin/staff");
}

export function createStaff(payload: {
  email: string;
  first_name: string;
  last_name: string;
  middle_name?: string | null;
  birth_date?: string | null;
  position?: string | null;
  permissions: string[];
}): Promise<StaffCreateResult> {
  return api.post("/admin/staff", payload);
}

export function updateStaff(
  userId: string,
  payload: {
    first_name?: string;
    last_name?: string;
    middle_name?: string | null;
    birth_date?: string | null;
    position?: string | null;
    permissions?: string[];
    is_active?: boolean;
  },
): Promise<StaffUser> {
  return api.put(`/admin/staff/${userId}`, payload);
}

export function deleteStaff(userId: string): Promise<StaffUser> {
  return api.delete(`/admin/staff/${userId}`);
}

// ---------- Пользователи (баны, данные, IP) ----------

export type PlatformUserStatus = "all" | "active" | "banned";

export interface PlatformUser {
  id: string;
  full_name: string | null;
  first_name: string | null;
  last_name: string | null;
  email: string;
  birth_date: string | null;
  release_count: number;
  is_active: boolean;
  banned_until: string | null;
  ban_reason: string | null;
  last_ip: string | null;
  created_at: string;
}

export interface PlatformUserList {
  items: PlatformUser[];
  total: number;
  page: number;
  page_size: number;
}

export interface UserTicket {
  id: string;
  subject: string;
  message: string;
  status: string;
  created_at: string;
}

export interface UserTransaction {
  id: string;
  release_title: string | null;
  amount: number;
  tx_type: string;
  description: string | null;
  created_at: string;
}

export interface PlatformUserDetail {
  id: string;
  full_name: string | null;
  first_name: string | null;
  last_name: string | null;
  middle_name: string | null;
  email: string;
  birth_date: string | null;
  artist_name: string | null;
  last_ip: string | null;
  is_active: boolean;
  banned_until: string | null;
  ban_reason: string | null;
  created_at: string;
  transactions: UserTransaction[];
  tickets: UserTicket[];
}

export interface PlatformRelease {
  id: string;
  title: string;
  artist: string;
  genre: string;
  cover_url: string | null;
  audio_url: string | null;
  status: ReleaseStatus;
  created_at: string;
}

export function listPlatformUsers(params: {
  q?: string;
  status?: PlatformUserStatus;
  page: number;
  page_size: number;
}): Promise<PlatformUserList> {
  const query = new URLSearchParams();
  if (params.q) query.set("q", params.q);
  if (params.status && params.status !== "all") query.set("status", params.status);
  query.set("page", String(params.page));
  query.set("page_size", String(params.page_size));
  return api.get(`/admin/users?${query.toString()}`);
}

export function getPlatformUserDetail(userId: string): Promise<PlatformUserDetail> {
  return api.get(`/admin/users/${userId}`);
}

export function getPlatformUserReleases(
  userId: string,
  status?: ReleaseStatus | null,
): Promise<PlatformRelease[]> {
  const query = status ? `?status=${encodeURIComponent(status)}` : "";
  return api.get(`/admin/users/${userId}/releases${query}`);
}

export function banUser(
  userId: string,
  reason: string,
  days: number | null,
): Promise<PlatformUserDetail> {
  return api.put(`/admin/users/${userId}/ban`, { reason, days });
}

export function unbanUser(userId: string): Promise<PlatformUserDetail> {
  return api.put(`/admin/users/${userId}/unban`, {});
}

export function deletePlatformUser(userId: string): Promise<void> {
  return api.delete(`/admin/users/${userId}`);
}

export function updateUserRelease(
  userId: string,
  releaseId: string,
  payload: {
    title?: string;
    genre?: string;
    status?: ReleaseStatus;
  },
): Promise<PlatformRelease> {
  return api.put(`/admin/users/${userId}/releases/${releaseId}`, payload);
}

export function deleteUserRelease(userId: string, releaseId: string): Promise<void> {
  return api.delete(`/admin/users/${userId}/releases/${releaseId}`);
}

export async function getReleases(
  params: AdminReleaseListParams = {},
): Promise<AdminRelease[]> {
  const query = new URLSearchParams();
  if (params.status) query.set("status", params.status);
  if (params.search) query.set("search", params.search);
  if (params.sort) query.set("sort", params.sort);
  const qs = query.toString();
  return api.get(`/admin/releases${qs ? `?${qs}` : ""}`);
}

export function getReleaseDetail(releaseId: string): Promise<AdminReleaseDetail> {
  return api.get(`/admin/releases/${releaseId}`);
}

export function updateRelease(
  releaseId: string,
  payload: AdminReleaseUpdatePayload,
): Promise<AdminReleaseDetail> {
  return api.put(`/admin/releases/${releaseId}`, payload);
}

// ---------- Финансы ----------

export interface UserBalance {
  id: string;
  artist_name: string;
  email: string;
  balance: number;
  last_transaction: Transaction | null;
}

export interface UserRef {
  id: string;
  artist_name: string;
  email: string;
}

export interface TransactionListItem {
  id: string;
  user: UserRef;
  release_title: string | null;
  amount: number;
  tx_type: string;
  description: string | null;
  created_by: UserRef | null;
  created_at: string;
}

export interface UserTransaction {
  id: string;
  release_title: string | null;
  amount: number;
  tx_type: string;
  description: string | null;
  created_at: string;
}

export interface ReleaseBrief {
  id: string;
  title: string;
  artist: string;
  genre: string;
  status: string;
  created_at: string;
}

export interface CreateTransactionPayload {
  user_id: string;
  release_id?: string | null;
  amount: number;
  description?: string | null;
}

export function getUsersWithBalance(): Promise<UserBalance[]> {
  return api.get("/admin/users/with-balance");
}

export function getTransactions(filters?: {
  user_id?: string;
  date_from?: string;
  date_to?: string;
}): Promise<TransactionListItem[]> {
  const params = new URLSearchParams();
  if (filters?.user_id) params.set("user_id", filters.user_id);
  if (filters?.date_from) params.set("date_from", filters.date_from);
  if (filters?.date_to) params.set("date_to", filters.date_to);
  const query = params.toString();
  return api.get(`/admin/transactions${query ? `?${query}` : ""}`);
}

export function createTransaction(payload: CreateTransactionPayload): Promise<TransactionListItem> {
  return api.post("/admin/transactions", payload);
}

export function getUserTransactions(userId: string): Promise<UserTransaction[]> {
  return api.get(`/admin/users/${userId}/transactions`);
}

export function getUserReleases(userId: string): Promise<ReleaseBrief[]> {
  return api.get(`/admin/users/${userId}/releases`);
}

export const TX_TYPE_LABELS: Record<string, string> = {
  royalty: "Роялти",
  payment: "Платёж",
  commission: "Комиссия",
  withdrawal: "Вывод",
  other: "Другое",
};

// ---------- Финансы (кошельки, новая система) ----------

export interface AdminFinanceUser {
  id: string;
  first_name: string | null;
  last_name: string | null;
  middle_name: string | null;
  email: string;
  artist_name: string | null;
  balance: number;
  created_at: string;
}

export interface AdminFinanceUserPage {
  items: AdminFinanceUser[];
  total: number;
  page: number;
  page_size: number;
}

export interface AdminFinanceUserDetail {
  id: string;
  first_name: string | null;
  last_name: string | null;
  middle_name: string | null;
  email: string;
  birth_date: string | null;
  created_at: string;
  balance: number;
}

export interface AdminFinanceCreator {
  id: string;
  full_name: string | null;
  email: string;
}

export interface AdminFinanceUserRef {
  id: string;
  full_name: string | null;
  email: string;
}

export interface AdminFinanceReleaseRef {
  id: string;
  title: string;
  artist: string;
}

export interface AdminFinanceTransaction {
  id: string;
  transaction_number: string;
  amount: number;
  type: string;
  status: string;
  description: string | null;
  user: AdminFinanceUserRef;
  release: AdminFinanceReleaseRef | null;
  created_by: AdminFinanceCreator | null;
  created_at: string;
}

export interface AdminFinanceTransactionsPage {
  items: AdminFinanceTransaction[];
  total: number;
  page: number;
  page_size: number;
}

export interface CreateFinanceTransactionPayload {
  user_id: string;
  type: "deposit" | "withdrawal";
  amount: number;
  description: string;
}

export const FINANCE_TX_TYPE_LABELS: Record<string, string> = {
  deposit: "Пополнение",
  withdrawal: "Списание",
  release_payment: "Оплата релиза",
  refund: "Возврат",
  admin_adjustment: "Корректировка",
};

export const FINANCE_TX_STATUS_LABELS: Record<string, string> = {
  pending: "В обработке",
  completed: "Выполнена",
  failed: "Ошибка",
  cancelled: "Отменена",
};

export function getFinanceUsers(params: {
  q?: string;
  sort?: "created_at" | "name" | "balance";
  page?: number;
  page_size?: number;
}): Promise<AdminFinanceUserPage> {
  const query = new URLSearchParams();
  if (params.q) query.set("q", params.q);
  if (params.sort) query.set("sort", params.sort);
  query.set("page", String(params.page ?? 1));
  query.set("page_size", String(params.page_size ?? 20));
  return api.get(`/admin/finance/users?${query}`);
}

export function getFinanceUserDetail(userId: string): Promise<AdminFinanceUserDetail> {
  return api.get(`/admin/finance/users/${userId}`);
}

export function getFinanceUserTransactions(
  userId: string,
  page = 1,
  pageSize = 20,
): Promise<AdminFinanceTransactionsPage> {
  return api.get(
    `/admin/finance/users/${userId}/transactions?page=${page}&page_size=${pageSize}`,
  );
}

export function createFinanceTransaction(
  payload: CreateFinanceTransactionPayload,
): Promise<AdminFinanceTransaction> {
  return api.post("/admin/finance/transactions", payload);
}

export function getFinanceTransaction(
  txnId: string,
): Promise<AdminFinanceTransaction> {
  return api.get(`/admin/finance/transactions/${txnId}`);
}

export function listFinanceTransactions(params: {
  q?: string;
  tx_type?: string;
  date_from?: string;
  date_to?: string;
  sort?: "created_at" | "amount";
  order?: "asc" | "desc";
  page?: number;
  page_size?: number;
}): Promise<AdminFinanceTransactionsPage> {
  const query = new URLSearchParams();
  if (params.q) query.set("q", params.q);
  if (params.tx_type) query.set("tx_type", params.tx_type);
  if (params.date_from) query.set("date_from", params.date_from);
  if (params.date_to) query.set("date_to", params.date_to);
  if (params.sort) query.set("sort", params.sort);
  if (params.order) query.set("order", params.order);
  query.set("page", String(params.page ?? 1));
  query.set("page_size", String(params.page_size ?? 50));
  return api.get(`/admin/finance/transactions?${query}`);
}

// ---------- Поддержка ----------

export type TicketStatus = "created" | "in_work" | "answered";

export interface TicketUser {
  id: string;
  artist_name: string | null;
  email: string;
}

export interface Ticket {
  id: string;
  user: TicketUser;
  subject: string;
  message: string;
  status: TicketStatus;
  is_urgent: boolean;
  created_at: string;
  updated_at: string;
}

export interface TicketMessage {
  id: string;
  user_id: string;
  author_name: string | null;
  message: string;
  is_from_staff: boolean;
  created_at: string;
}

export interface TicketDetail extends Ticket {
  messages: TicketMessage[];
}

export const TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  created: "Создан",
  in_work: "В работе",
  answered: "Отвечен",
};

export const TICKET_STATUS_LIST: TicketStatus[] = ["created", "in_work", "answered"];

export function listTickets(status?: TicketStatus | null): Promise<Ticket[]> {
  const query = status ? `?status=${encodeURIComponent(status)}` : "";
  return api.get(`/tickets${query}`);
}

export function getTicketDetail(ticketId: string): Promise<TicketDetail> {
  return api.get(`/tickets/${ticketId}`);
}

export function updateTicketStatus(
  ticketId: string,
  ticketStatus: TicketStatus,
): Promise<Ticket> {
  return api.put(`/tickets/${ticketId}/status`, { status: ticketStatus });
}

export function replyTicket(ticketId: string, message: string): Promise<TicketDetail> {
  return api.post(`/tickets/${ticketId}/reply`, { message });
}

// ---------- Глобальные настройки ----------

export interface GlobalSetting {
  key: string;
  value: unknown;
  description: string | null;
  updated_at: string;
  updated_by: string | null;
}

export function getAdminSettings(): Promise<GlobalSetting[]> {
  return api.get("/admin/settings");
}

export function updateAdminSetting(
  key: string,
  value: unknown,
  description?: string | null,
): Promise<GlobalSetting> {
  return api.put(`/admin/settings/${encodeURIComponent(key)}`, {
    value,
    ...(description !== undefined ? { description } : {}),
  });
}

// ---------- Рассылка уведомлений ----------

export interface BroadcastStats {
  user_count: number;
  last_broadcast_at: string | null;
}

export interface BroadcastResult {
  sent_count: number;
}

export function getBroadcastStats(): Promise<BroadcastStats> {
  return api.get("/admin/notifications/broadcast/stats");
}

export function sendBroadcast(payload: {
  title: string;
  message: string;
}): Promise<BroadcastResult> {
  return api.post("/admin/notifications/broadcast", payload);
}