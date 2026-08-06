import { useCallback, useEffect, useState } from "react";

import {
  FALLBACK_SETTINGS,
  getPublicSettings,
  type PublicSettings,
} from "../api/settings";

const POLL_INTERVAL_MS = 15000;

export type { PublicSettings };

/** Публичные настройки с опросом каждые 15 с — цены меняются без перезагрузки. */
export function usePublicSettings(): {
  settings: PublicSettings;
  loading: boolean;
  refresh: () => Promise<void>;
} {
  const [settings, setSettings] = useState<PublicSettings>(FALLBACK_SETTINGS);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const partial = await getPublicSettings();
      setSettings({ ...FALLBACK_SETTINGS, ...partial });
    } catch {
      // Оставляем последние известные значения
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), POLL_INTERVAL_MS);

    function onVisible() {
      if (document.visibilityState === "visible") void refresh();
    }
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  return { settings, loading, refresh };
}