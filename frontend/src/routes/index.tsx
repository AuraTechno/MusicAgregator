import { lazy } from "react";
import { createBrowserRouter, Navigate } from "react-router-dom";

import { AppLayout } from "../components/layout/AppLayout";
import { ProtectedRoute } from "../components/ProtectedRoute";
import { AuthPage } from "../pages/AuthPage";
import { LandingPage } from "../pages/LandingPage";
import { NotFoundPage } from "../pages/NotFoundPage";

/**
 * Страницы приложения грузятся лениво (React.lazy + Suspense):
 * скелетон в AppLayout показывается мгновенно, пока подгружается чанк.
 */
const DashboardPage = lazy(() =>
  import("../pages/DashboardPage").then((module) => ({ default: module.DashboardPage })),
);
const ReleasesPage = lazy(() =>
  import("../pages/ReleasesPage").then((module) => ({ default: module.ReleasesPage })),
);
const ReleaseTermsPage = lazy(() =>
  import("../pages/ReleaseTermsPage").then((module) => ({ default: module.ReleaseTermsPage })),
);
const ReleaseStartPage = lazy(() =>
  import("../pages/ReleaseStartPage").then((module) => ({ default: module.ReleaseStartPage })),
);
const ReleaseInfoPage = lazy(() =>
  import("../pages/ReleaseInfoPage").then((module) => ({ default: module.ReleaseInfoPage })),
);
const ReleaseTracksPage = lazy(() =>
  import("../pages/ReleaseTracksPage").then((module) => ({ default: module.ReleaseTracksPage })),
);
const ReleaseFilesPage = lazy(() =>
  import("../pages/ReleaseFilesPage").then((module) => ({ default: module.ReleaseFilesPage })),
);
const ReleaseSubmitPage = lazy(() =>
  import("../pages/ReleaseSubmitPage").then((module) => ({ default: module.ReleaseSubmitPage })),
);
const ReleasePaymentPage = lazy(() =>
  import("../pages/ReleasePaymentPage").then((module) => ({ default: module.ReleasePaymentPage })),
);
const ReleaseDetailPage = lazy(() =>
  import("../pages/ReleaseDetailPage").then((module) => ({ default: module.ReleaseDetailPage })),
);
const SupportPage = lazy(() =>
  import("../pages/SupportPage").then((module) => ({ default: module.SupportPage })),
);
const ProfilePage = lazy(() =>
  import("../pages/ProfilePage").then((module) => ({ default: module.ProfilePage })),
);
const WalletPage = lazy(() =>
  import("../pages/WalletPage").then((module) => ({ default: module.WalletPage })),
);
const NotificationsPage = lazy(() =>
  import("../pages/NotificationsPage").then((module) => ({ default: module.NotificationsPage })),
);

export const router = createBrowserRouter([
  {
    path: "/",
    element: <LandingPage />,
  },
  {
    path: "/auth",
    element: <AuthPage />,
  },
  {
    path: "/app",
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { index: true, element: <Navigate to="/app/dashboard" replace /> },
          { path: "dashboard", element: <DashboardPage /> },
          { path: "releases", element: <ReleasesPage /> },
          { path: "releases/:id", element: <ReleaseDetailPage /> },
          { path: "release/create/step1", element: <ReleaseTermsPage /> },
          { path: "release/create/step2", element: <ReleaseInfoPage /> },
          { path: "release/create/step3", element: <ReleaseTracksPage /> },
          { path: "release/create/step4", element: <ReleaseFilesPage /> },
          { path: "release/create/step5", element: <ReleaseSubmitPage /> },
          { path: "release/create/step6", element: <ReleasePaymentPage /> },
          { path: "release/create", element: <ReleaseStartPage /> },
          { path: "support", element: <SupportPage /> },
          { path: "profile", element: <ProfilePage /> },
          { path: "wallet", element: <WalletPage /> },
          { path: "notifications", element: <NotificationsPage /> },
        ],
      },
    ],
  },
  {
    path: "*",
    element: <NotFoundPage />,
  },
]);