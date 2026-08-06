import { Navigate, Outlet } from "react-router-dom";

import { useAuth } from "../auth/AuthContext";

interface PermissionRouteProps {
  code: string;
}

/** Доступ к вложенным маршрутам только при наличии разрешения <code>. */
export function PermissionRoute({ code }: PermissionRouteProps) {
  const { user, hasPermission } = useAuth();

  if (!user) {
    return <Navigate to="/admin/login" replace />;
  }

  if (!hasPermission(code)) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  return <Outlet />;
}