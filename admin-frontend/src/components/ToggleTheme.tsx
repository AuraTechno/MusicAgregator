import { Moon, Sun } from "lucide-react";
import { useState } from "react";
import { motion } from "framer-motion";

import { useTheme } from "../theme/ThemeContext";
import styles from "./ToggleTheme.module.css";

type Ripple = { x: number; y: number; id: number };

export function ToggleTheme() {
  const { theme, toggleTheme } = useTheme();
  const [spinning, setSpinning] = useState(false);
  const [ripple, setRipple] = useState<Ripple | null>(null);

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setRipple({
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
      id: Date.now(),
    });
    setSpinning(true);
    toggleTheme();
    window.setTimeout(() => setSpinning(false), 600);
  };

  const isDark = theme === "dark";

  return (
    <>
      {ripple && (
        <motion.div
          key={ripple.id}
          className={styles.ripple}
          style={{
            left: ripple.x - 12,
            top: ripple.y - 12,
            background: "var(--bg-card)",
          }}
          initial={{ scale: 0, opacity: 1 }}
          animate={{
            scale: Math.hypot(window.innerWidth, window.innerHeight) / 12,
            opacity: 0,
          }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          onAnimationComplete={() => setRipple(null)}
        />
      )}
      <button
        type="button"
        className={`${styles.toggle} ${spinning ? styles.spin : ""}`}
        onClick={handleClick}
        aria-label={isDark ? "Включить светлую тему" : "Включить тёмную тему"}
        title={isDark ? "Светлая тема" : "Тёмная тема"}
      >
        {isDark ? <Moon size={18} /> : <Sun size={18} />}
      </button>
    </>
  );
}
