import { motion } from "framer-motion";
import SidebarContent from "@/components/layout/SidebarContent";

export default function Sidebar({ portal, nav, collapsed, onToggle }) {
  return (
    <motion.aside
      animate={{ width: collapsed ? 76 : 252 }}
      initial={false}
      transition={{ type: "spring", stiffness: 380, damping: 34 }}
      className="sticky top-0 hidden h-screen shrink-0 overflow-hidden border-r border-white/[0.06] bg-ink lg:flex lg:flex-col"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-brand/20 to-transparent" aria-hidden="true" />
      <div className="relative z-10 h-full">
        <SidebarContent portal={portal} nav={nav} collapsed={collapsed} onToggle={onToggle} />
      </div>
    </motion.aside>
  );
}