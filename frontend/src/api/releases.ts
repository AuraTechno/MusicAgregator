import { api, uploadFile } from "./client";

export type ReleaseStatus = "draft" | "pending" | "moderation" | "rejected" | "released";

export interface Collaborator {
  name: string;
  share_percent: number;
}

export interface Release {
  id: string;
  user_id: string;
  title: string;
  artist: string;
  genre: string;
  release_type: string;
  instrumental_rights: string;
  release_date: string | null;
  vk_link: string | null;
  yandex_music_link: string | null;
  apple_music_link: string | null;
  youtube_music_link: string | null;
  spotify_link: string | null;
  files_link: string | null;
  pitch: string | null;
  confirmed_owner: boolean;
  confirmed_access: boolean;
  cover_url: string | null;
  cover_preview_url: string | null;
  upc: string | null;
  audio_url: string | null;
  collaborators: Collaborator[];
  status: ReleaseStatus;
  comment: string | null;
  moderation_comment: string | null;
  submitted_at: string | null;
  last_step: number;
  created_at: string;
}

export type ReleaseType = "single" | "ep" | "album";
export type InstrumentalRights = "own" | "purchased_exclusive" | "purchased_rental";

export interface CreateReleasePayload {
  title: string;
  artist?: string;
  genre: string;
  release_type?: ReleaseType;
  instrumental_rights?: InstrumentalRights;
  release_date?: string;
  vk_link?: string;
  yandex_music_link?: string;
  apple_music_link?: string;
  youtube_music_link?: string;
  spotify_link?: string;
  cover_url?: string;
  audio_url?: string;
  collaborators?: Collaborator[];
  comment?: string;
}

export interface Track {
  id: string;
  release_id: string;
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

export interface TrackPayload {
  title: string;
  artist: string;
  author: string;
  composer: string;
  tiktok_hint?: string;
  explicit: boolean;
  lyrics?: string;
}

export const MAX_TRACKS_BY_TYPE: Record<ReleaseType, number> = {
  single: 1,
  ep: 20,
  album: 20,
};

export function createRelease(payload: CreateReleasePayload): Promise<Release> {
  return api.post<Release>("/releases", payload);
}

export function getRelease(releaseId: string): Promise<Release> {
  return api.get<Release>(`/releases/${releaseId}`);
}

export function updateRelease(
  releaseId: string,
  payload: CreateReleasePayload,
): Promise<Release> {
  return api.put<Release>(`/releases/${releaseId}`, payload);
}

export function getReleaseTracks(releaseId: string): Promise<Track[]> {
  return api.get<Track[]>(`/releases/${releaseId}/tracks`);
}

export function saveReleaseTracks(releaseId: string, tracks: TrackPayload[]): Promise<Track[]> {
  return api.put<Track[]>(`/releases/${releaseId}/tracks`, tracks);
}

export interface ReleaseFilesPayload {
  files_link?: string;
  comment?: string;
  pitch?: string;
  confirmed_owner?: boolean;
  confirmed_access?: boolean;
}

export function saveReleaseFiles(
  releaseId: string,
  payload: ReleaseFilesPayload,
): Promise<Release> {
  return api.put<Release>(`/releases/${releaseId}/files`, payload);
}

export function getMyReleases(): Promise<Release[]> {
  return api.get<Release[]>("/releases");
}

/** Отправить черновик релиза на модерацию. */
export function submitRelease(releaseId: string): Promise<Release> {
  return api.post<Release>(`/releases/${releaseId}/submit`);
}

/** Последний черновик пользователя (для восстановления работы). */
export function getLatestDraft(): Promise<Release> {
  return api.get<Release>("/releases/draft");
}

/** Удалить черновик релиза. */
export function deleteRelease(releaseId: string): Promise<void> {
  return api.delete(`/releases/${releaseId}`);
}

/** Загрузить обложку релиза с прогрессом. */
export function uploadReleaseCover(
  releaseId: string,
  file: File,
  onProgress?: (percent: number) => void,
): Promise<Release> {
  return uploadFile<Release>(`/releases/${releaseId}/cover`, file, "file", onProgress);
}