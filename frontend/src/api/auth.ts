import { api } from "./client";

export interface User {
  id: string;
  email: string;
  artist_name: string | null;
  first_name: string | null;
  last_name: string | null;
  middle_name: string | null;
  birth_date: string | null;
  role_id: string | null;
  role_name: string | null;
  is_active: boolean;
  created_at: string;
  permissions: string[];
}

export interface RegisterPayload {
  email: string;
  password: string;
  first_name: string;
  last_name: string;
  middle_name?: string;
  birth_date: string;
  artist_name?: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface UserAdmin {
  id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  middle_name: string | null;
  birth_date: string | null;
  artist_name: string | null;
  is_active: boolean;
  created_at: string;
}

export function register(payload: RegisterPayload): Promise<AuthResponse> {
  return api.post<AuthResponse>("/register", payload);
}

export function login(payload: LoginPayload): Promise<AuthResponse> {
  return api.post<AuthResponse>("/login", payload);
}

export function getMe(): Promise<User> {
  return api.get<User>("/me");
}

export function listUsers(q?: string): Promise<UserAdmin[]> {
  const params = q ? `?${new URLSearchParams({ q })}` : "";
  return api.get<UserAdmin[]>(`/users${params}`);
}

export function searchUsers(q: string): Promise<UserAdmin[]> {
  return api.get<UserAdmin[]>(`/users/search?q=${encodeURIComponent(q)}`);
}