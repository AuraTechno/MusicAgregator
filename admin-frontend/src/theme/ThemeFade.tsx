import { motion, useAnimationControls } from "framer-motion";
import { useEffect, useRef, type ReactNode } from "react";

import { useTheme } from "./ThemeContext";

export function ThemeFade({ children }: { children: ReactNode }) {
  const { theme } = useTheme();
  const controls = useAnimationControls();
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    void controls.start({
      opacity: [1, 0.35, 1],
      y: [0, 5, 0],
      transition: { duration: 0.2, ease: "easeOut" },
    });
  }, [theme, controls]);

  return (
    <motion.div animate={controls} style={{ width: "100%" }}>
      {children}
    </motion.div>
  );
}
