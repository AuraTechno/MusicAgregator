import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type Theme = "dark" | "light";

interface ThemeContextValue {
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
}

interface ThemeProviderProps {
  children: ReactNode;
  /** Тема по умолчанию, если ничего не сохранено (по умолчанию "dark"). */
  defaultTheme?: Theme;
}

const THEME_STORAGE_KEY = "theme";

/**
 * Читает тему в порядке приоритета:
 * 1. data-theme с <html> (например, проставленный SSR-хостом);
 * 2. localStorage;
 * 3. null, если нигде не задана.
 */
function readStoredTheme(): Theme | null {
  if (typeof document === "undefined") return null;

  const htmlTheme = document.documentElement.getAttribute("data-theme");
  if (htmlTheme === "dark" || htmlTheme === "light") return htmlTheme;

  const saved = localStorage.getItem(THEME_STORAGE_KEY);
  if (saved === "dark" || saved === "light") return saved;

  return null;
}

/** Начальная тема для первого рендера (используется и в main.tsx до mount). */
export function getInitialTheme(defaultTheme: Theme = "dark"): Theme {
  return readStoredTheme() ?? defaultTheme;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children, defaultTheme = "dark" }: ThemeProviderProps) {
  const [theme, setThemeState] = useState<Theme>(() => getInitialTheme(defaultTheme));

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  const setTheme = useCallback((next: Theme) => setThemeState(next), []);

  const toggleTheme = useCallback(() => {
    setThemeState((current) => (current === "dark" ? "light" : "dark"));
  }, []);

  const value = useMemo(
    () => ({ theme, toggleTheme, setTheme }),
    [theme, toggleTheme, setTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme должен использоваться внутри <ThemeProvider>");
  }
  return context;
}
