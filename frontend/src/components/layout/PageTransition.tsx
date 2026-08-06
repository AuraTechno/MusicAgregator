import { motion } from "framer-motion";
import type { ReactNode } from "react";

import { pageAnimate, pageExit, pageInitial, pageTransition } from "../../lib/motion";

interface PageTransitionProps {
  children: ReactNode;
}

export function PageTransition({ children }: PageTransitionProps) {
  return (
    <motion.div
      className="page-transition"
      initial={pageInitial}
      animate={pageAnimate}
      exit={pageExit}
      transition={pageTransition}
    >
      {children}
    </motion.div>
  );
}