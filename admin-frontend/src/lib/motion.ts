import type { Transition, Variants } from "framer-motion";

export const pageTransition: Transition = {
  duration: 0.2,
  ease: "easeInOut",
};

export const pageInitial = { opacity: 0, y: 8 };
export const pageAnimate = { opacity: 1, y: 0 };
export const pageExit = {
  opacity: 0,
  y: -8,
  transition: { duration: 0.05, ease: "easeInOut" as const },
};

export const staggerContainer: Variants = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.03,
      delayChildren: 0.04,
    },
  },
};

export const fadeItem: Variants = {
  hidden: { opacity: 0, y: 6 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.2, ease: "easeOut" },
  },
};