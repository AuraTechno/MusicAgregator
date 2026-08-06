export const CREATING_RELEASE_KEY = "release_creating_id";

/** Путь последнего шага мастера, с которого продолжаем редактирование черновика. */
export const STEP_PATHS: Record<number, string> = {
  2: "/app/release/create/step2",
  3: "/app/release/create/step3",
  4: "/app/release/create/step4",
};

export function stepPathFor(lastStep: number): string {
  return STEP_PATHS[lastStep] ?? STEP_PATHS[2];
}

export function getCreatingReleaseId(): string | null {
  return window.sessionStorage.getItem(CREATING_RELEASE_KEY);
}

export function setCreatingReleaseId(id: string): void {
  window.sessionStorage.setItem(CREATING_RELEASE_KEY, id);
}

export function clearCreatingReleaseId(): void {
  window.sessionStorage.removeItem(CREATING_RELEASE_KEY);
}