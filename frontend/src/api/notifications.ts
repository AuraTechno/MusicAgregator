import { api } from "./client";

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  data: Record<string, unknown> | null;
  is_read: boolean;
  created_at: string;
}

export interface NotificationsPage {
  items: NotificationItem[];
  total: number;
  page: number;
  page_size: number;
}

export interface UnreadCount {
  count: number;
}

export type NotificationReadFilter = "all" | "unread" | "read";

export function getNotifications(
  read: NotificationReadFilter = "all",
  page = 1,
  pageSize = 10,
): Promise<NotificationsPage> {
  return api.get<NotificationsPage>(
    `/notifications?read=${read}&page=${page}&page_size=${pageSize}`,
  );
}

export function getUnreadNotificationsCount(): Promise<UnreadCount> {
  return api.get<UnreadCount>("/notifications/unread-count");
}

export function markNotificationRead(id: string): Promise<NotificationItem> {
  return api.put<NotificationItem>(`/notifications/${id}/read`, {});
}

export function markAllNotificationsRead(): Promise<UnreadCount> {
  return api.put<UnreadCount>("/notifications/read-all", {});
}
