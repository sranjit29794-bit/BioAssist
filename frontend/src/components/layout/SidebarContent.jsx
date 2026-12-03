import { Link, useLocation } from "@tanstack/react-router";
import { ChevronLeft, Sparkles } from "lucide-react";
import LogoMark from "@/components/brand/LogoMark";
import Tooltip from "@/components/kit/Tooltip";
import { cn } from "@/lib/utils";

function isActive(pathname, item) {
  if (item.exact) return pathname === item.to;
  return pathname === item.to || pathname.startsWith(`${item.to}/`);
}

export default function SidebarContent({ portal, nav, collapsed = false, onNavigate, onToggle }) {
  const { pathname } = useLocation();

  return (
    <div className="flex h-full flex-col">
      <div className={cn("flex items-center gap-2.5 px-4 pb-4 pt-5", collapsed && "justify-center px-0")}>
        <LogoMark className="size-9 shrink-0" />
        {!collapsed && (
          <div className="min-w-0">
            <p className="truncate font-heading text-[14px] font-semibold tracking-tight text-white">
              BioAssist AI
            </p>
            <p className="truncate font-mono text-[9.5px] uppercase tracking-[0.16em] text-white/35">
              {portal.short} portal
            </p>
          </div>
        )}
      </div>

      <div className={cn("mx-3 h-px bg-white/[0.08]", collapsed && "mx-4")} />

      <nav className="mt-3 flex-1 space-y-0.5 overflow-y-auto px-2.5 pb-2">
        {!collapsed && (
          <p className="px-2.5 pb-1.5 font-mono text-[9.5px] uppercase tracking-[0.16em] text-white/25">
            Workspace
          </p>
        )}
        {nav.map((item) => {
          const active = isActive(pathname, item);
          const Icon = item.icon;
          const link = (
            <Link
              key={item.to}
              to={item.to}
              onClick={onNavigate}
              className={cn(
                "group relative flex h-10 items-center gap-2.5 rounded-xl px-2.5 text-[13px] font-medium transition-colors",
                collapsed && "justify-center px-0",
                active ? "bg-white/[0.08] text-white" : "text-white/55 hover:bg-white/[0.04] hover:text-white/85"
              )}
            >
              {active && (
                <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full bg-signature shadow-[0_0_14px_rgba(34,211,238,0.8)]" />
              )}
              <Icon
                className={cn("size-[17px] shrink-0 transition-colors", active ? "text-aqua" : "text-white/45 group-hover:text-white/75")}
                aria-hidden="true"
              />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </Link>
          );

          return collapsed ? (
            <Tooltip key={item.to} label={item.label} side="right">
              {link}
            </Tooltip>
          ) : (
            link
          );
        })}
      </nav>

      <div className="px-2.5 pb-3">
        {!collapsed && (
          <div className="mb-2 rounded-xl border border-white/[0.08] bg-white/[0.03] p-3">
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-white/70">
              <Sparkles className="size-3 text-aqua" aria-hidden="true" />
              Mock mode is on
            </p>
            <p className="mt-1 text-[10.5px] leading-relaxed text-white/35">
              Screens read from local sample data until the FastAPI backend is connected.
            </p>
          </div>
        )}

        <div className={cn("flex items-center gap-1", collapsed && "flex-col")}>
          <Link
            to="/ui-kit"
            onClick={onNavigate}
            className={cn(
              "flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/[0.08] font-mono text-[10px] uppercase tracking-[0.1em] text-white/40 transition-colors hover:bg-white/[0.05] hover:text-white/70",
              collapsed && "size-8 flex-none"
            )}
          >
            {collapsed ? "UI" : "UI kit"}
          </Link>
          {onToggle && (
            <button
              type="button"
              onClick={onToggle}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="flex size-8 items-center justify-center rounded-lg border border-white/[0.08] text-white/40 transition-colors hover:bg-white/[0.05] hover:text-white/70"
            >
              <ChevronLeft className={cn("size-4 transition-transform", collapsed && "rotate-180")} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}