import { motion, useReducedMotion } from "framer-motion";
import { useLocation } from "@tanstack/react-router";

export default function PageTransition({ children }) {
  const reduce = useReducedMotion();
  const { pathname } = useLocation();

  return (
    <motion.div
      key={pathname}
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}