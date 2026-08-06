import { AnimatePresence } from "framer-motion";
import { Suspense } from "react";
import { Outlet, useLocation } from "react-router-dom";

import { Footer } from "./Footer";
import { Header } from "./Header";
import { PageFallback } from "./PageFallback";
import { PageTransition } from "./PageTransition";
import { Sidebar } from "./Sidebar";
import styles from "./AppLayout.module.css";

export function AppLayout() {
  const location = useLocation();

  return (
    <div className={styles.layout}>
      <Sidebar />
      <div className={styles.main}>
        <Header />
        <main className={styles.content}>
          {/* Suspense: скелетон показывается мгновенно, пока грузится чанк/данные */}
          <Suspense fallback={<PageFallback />}>
            {/* wait: старый контент уходит за 0.05s (мгновенно) и полностью размонтируется
                до монтирования нового — страницы никогда не накладываются друг на друга */}
            <AnimatePresence mode="wait" initial={false}>
              <PageTransition key={location.pathname}>
                <Outlet />
              </PageTransition>
            </AnimatePresence>
          </Suspense>
        </main>
        <Footer />
      </div>
    </div>
  );
}