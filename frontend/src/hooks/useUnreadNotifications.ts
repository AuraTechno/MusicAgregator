import { useCallback, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";

import { useAuth } from "../auth/AuthContext";
import { getUnreadNotificationsCount } from "../api/notifications";

export const NOTIFICATIONS_READ_CHANGED_EVENT = "notifications:read-changed";

const POLL_INTERVAL_MS = 10000;

/** Событие для мгновенного обновления счётчика после прочтения уведомления. */
export function notifyNotificationsReadChanged(): void {
  window.dispatchEvent(new Event(NOTIFICATIONS_READ_CHANGED_EVENT));
}

/** Количество непрочитанных уведомлений с опросом и обновлением по событию. */
export function useUnreadNotifications(): number {
  const { user } = useAuth();
  const location = useLocation();
  const [count, setCount] = useState(0);

  const refresh = useCallback(() => {
    if (!user) {
      setCount(0);
      return;
    }
    getUnreadNotificationsCount()
      .then((result) => setCount(result.count))
      .catch(() => {
        /* счётчик не критичен */
      });
  }, [user]);

  useEffect(() => {
    refresh();
    const timer = window.setInterval(() => refresh(), POLL_INTERVAL_MS);

    function onVisible() {
      if (document.visibilityState === "visible") refresh();
    }
    function onReadChanged() {
      refresh();
    }
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener(NOTIFICATIONS_READ_CHANGED_EVENT, onReadChanged);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener(NOTIFICATIONS_READ_CHANGED_EVENT, onReadChanged);
    };
  }, [refresh, location.pathname]);

  return count;
}