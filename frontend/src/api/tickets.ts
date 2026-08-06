import { api } from "./client";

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

export function createTicket(payload: {
  subject: string;
  message: string;
}): Promise<Ticket> {
  return api.post("/tickets", payload);
}

export function listTickets(status?: TicketStatus | null): Promise<Ticket[]> {
  const query = status ? `?status=${encodeURIComponent(status)}` : "";
  return api.get(`/tickets${query}`);
}

export function getTicketDetail(ticketId: string): Promise<TicketDetail> {
  return api.get(`/tickets/${ticketId}`);
}

export function replyTicket(ticketId: string, message: string): Promise<TicketDetail> {
  return api.post(`/tickets/${ticketId}/reply`, { message });
}
