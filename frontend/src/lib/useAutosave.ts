import { useEffect, useRef } from "react";

/**
 * Автосохранение черновика:
 * - дебаунс сохранение при изменении полей (deps),
 * - принудительный сброс сохранения при размонтировании страницы и закрытии вкладки.
 *
 * Первый запуск эффекта (сразу после загрузки данных) не сохраняет.
 */
export function useAutosave(
  enabled: boolean,
  save: () => Promise<unknown>,
  deps: unknown[],
  delay = 700,
): void {
  const saveRef = useRef(save);
  saveRef.current = save;

  const firstRun = useRef(true);
  const timer = useRef<number | null>(null);
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    if (!enabled) return;
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
    }
    timer.current = window.setTimeout(() => {
      timer.current = null;
      void saveRef.current().catch(() => {
        /* автсохранение не должно блокировать пользователя */
      });
    }, delay);
    return () => {
      if (timer.current !== null) {
        window.clearTimeout(timer.current);
        timer.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    function flush() {
      if (!enabledRef.current) return;
      if (timer.current !== null) {
        window.clearTimeout(timer.current);
        timer.current = null;
      }
      void saveRef.current().catch(() => {
        /* ошибка при закрытии вкладки не показывается */
      });
    }
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);
}