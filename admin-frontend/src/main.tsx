import React from "react";
import ReactDOM from "react-dom/client";
import { RouterProvider } from "react-router-dom";
import { AuthProvider } from "./auth/AuthContext";
import { router } from "./routes";
import { ThemeProvider, getInitialTheme } from "./theme/ThemeContext";
import { ThemeFade } from "./theme/ThemeFade";
import "./index.css";

document.documentElement.setAttribute("data-theme", getInitialTheme());

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <ThemeProvider>
      <ThemeFade>
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
      </ThemeFade>
    </ThemeProvider>
  </React.StrictMode>,
);