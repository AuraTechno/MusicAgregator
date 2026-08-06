import { lazy } from "react";
import { createBrowserRouter, Navigate } from "react-router-dom";

import { PERMISSION } from "../api/admin";
import { AdminLayout } from "../components/layout/AdminLayout";
import { PermissionRoute } from "../components/PermissionRoute";
import { ProtectedRoute } from "../components/ProtectedRoute";
import { LoginPage } from "../pages/LoginPage";

/**
 * Страницы админки грузятся лениво (React.lazy + Suspense):
 * скелетон в AdminLayout показывается мгновенно, пока подгружается чанк.
 */
const DashboardPage = lazy(() =>
  import("../pages/DashboardPage").then((module) => ({ default: module.DashboardPage })),
);
const ModerationPage = lazy(() =>
  import("../pages/ModerationPage").then((module) => ({ default: module.ModerationPage })),
);
const FinancePage = lazy(() =>
  import("../pages/FinancePage").then((module) => ({ default: module.FinancePage })),
);
const FinanceUsersPage = lazy(() =>
  import("../pages/FinanceUsersPage").then((module) => ({ default: module.FinanceUsersPage })),
);
const FinanceUserDetailPage = lazy(() =>
  import("../pages/FinanceUserDetailPage").then((module) => ({
    default: module.FinanceUserDetailPage,
  })),
);
const FinanceTransactionsPage = lazy(() =>
  import("../pages/FinanceTransactionsPage").then((module) => ({
    default: module.FinanceTransactionsPage,
  })),
);
const SupportPage = lazy(() =>
  import("../pages/SupportPage").then((module) => ({ default: module.SupportPage })),
);
const UsersPage = lazy(() =>
  import("../pages/UsersPage").then((module) => ({ default: module.UsersPage })),
);
const StaffPage = lazy(() =>
  import("../pages/StaffPage").then((module) => ({ default: module.StaffPage })),
);
const SettingsPage = lazy(() =>
  import("../pages/SettingsPage").then((module) => ({ default: module.SettingsPage })),
);
const BroadcastPage = lazy(() =>
  import("../pages/BroadcastPage").then((module) => ({ default: module.BroadcastPage })),
);

export const router = createBrowserRouter([
  {
    path: "/admin/login",
    element: <LoginPage />,
  },
  {
    path: "/admin",
    element: <ProtectedRoute />,
    children: [
      {
        element: <AdminLayout />,
        children: [
          { index: true, element: <Navigate to="/admin/dashboard" replace /> },
          { path: "dashboard", element: <DashboardPage /> },
          {
            path: "moderation",
            element: <PermissionRoute code={PERMISSION.MODERATE_RELEASES} />,
            children: [{ index: true, element: <ModerationPage /> }],
          },
          {
            path: "finance",
            element: <PermissionRoute code={PERMISSION.MANAGE_FINANCE} />,
            children: [
              { index: true, element: <FinanceUsersPage /> },
              { path: "users", element: <FinanceUsersPage /> },
              { path: "users/:id", element: <FinanceUserDetailPage /> },
              { path: "transactions", element: <FinanceTransactionsPage /> },
              { path: "royalty", element: <FinancePage /> },
            ],
          },
          {
            path: "support",
            element: <PermissionRoute code={PERMISSION.HANDLE_SUPPORT} />,
            children: [{ index: true, element: <SupportPage /> }],
          },
          {
            path: "users",
            element: <PermissionRoute code={PERMISSION.MANAGE_USERS} />,
            children: [{ index: true, element: <UsersPage /> }],
          },
          {
            path: "staff",
            element: <PermissionRoute code={PERMISSION.MANAGE_STAFF} />,
            children: [{ index: true, element: <StaffPage /> }],
          },
          {
            path: "settings",
            element: <PermissionRoute code={PERMISSION.MANAGE_GLOBAL_SETTINGS} />,
            children: [{ index: true, element: <SettingsPage /> }],
          },
          {
            path: "notifications/broadcast",
            element: <PermissionRoute code={PERMISSION.MANAGE_NOTIFICATIONS} />,
            children: [{ index: true, element: <BroadcastPage /> }],
          },
        ],
      },
    ],
  },
  {
    path: "*",
    element: <Navigate to="/admin/dashboard" replace />,
  },
]);