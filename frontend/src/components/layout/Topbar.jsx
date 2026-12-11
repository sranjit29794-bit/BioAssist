import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import * as Popover from "@radix-ui/react-popover";
import { useNavigate } from "@tanstack/react-router";
import { Bell, ChevronDown, LogOut, Menu, Search, Sparkles, Ticket } from "lucide-react";
import Avatar from "@/components/kit/Avatar";
import Badge from "@/components/kit/Badge";
import { useAuth } from "@/context/AuthContext";

const NOTIFICATIONS = [
  { id: "n1", title: "Document approved", body: "GST certificate verified for your account.", time: "2h ago" },
  { id: "n2", title: "Ticket updated", body: "SR-1042 moved to in progress.", time: "5h ago" },
  { id: "n3", title: "New manual published", body: "BA-480 user manual rev. 4 is available.", time: "1d ago" },
];

export default function Topbar({ portal, onOpenPalette, onOpenNav }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate({ to: "/login", replace: true });
  };

  return (
    <header className="sticky top-0 z-40 h-16 border-b border-slate-200/70 glass">
      <div className="flex h-full items-center gap-2 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onOpenNav}
          aria-label="Open navigation"
          className="flex size-10 items-center justify-center rounded-lg text-ink/60 transition-colors hover:bg-ink/5 lg:hidden"
        >
          <Menu className="size-5" />
        </button>

        <div className="hidden items-center gap-2 sm:flex">
          <span className="font-heading text-[13px] font-semibold tracking-tight text-ink">
            {portal.name}
          </span>
          <Badge tone={portal.id === "admin" ? "dark" : "brand"} mono>
            {portal.short}
          </Badge>
        </div>

        <button
          type="button"
          onClick={onOpenPalette}
          className="ml-auto flex h-9 items-center gap-2 rounded-xl border border-slate-200/80 bg-white/70 px-2.5 text-ink/40 transition-colors hover:border-slate-300 hover:text-ink/70 sm:w-64"
        >
          <Search className="size-4" aria-hidden="true" />
          <span className="hidden text-[12.5px] sm:inline">Search or jump to…</span>
          <kbd className="ml-auto hidden rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] sm:block">
            ⌘K
          </kbd>
        </button>

        <Popover.Root>
          <Popover.Trigger asChild>
            <button
              type="button"
              aria-label="Notifications"
              className="relative flex size-10 items-center justify-center rounded-xl text-ink/55 transition-colors hover:bg-ink/5 hover:text-ink"
            >
              <Bell className="size-[18px]" />
              <span className="absolute right-2.5 top-2.5 size-1.5 rounded-full bg-aqua ring-2 ring-white" />
            </button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              align="end"
              sideOffset={8}
              className="z-50 w-[320px] rounded-2xl border border-slate-200/80 bg-white p-2 shadow-xl data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
            >
              <div className="flex items-center justify-between px-2 py-1.5">
                <p className="font-heading text-[12.5px] font-semibold text-ink">Notifications</p>
                <span className="font-mono text-[10px] text-ink/35">3 new</span>
              </div>
              <ul className="space-y-0.5">
                {NOTIFICATIONS.map((item) => (
                  <li key={item.id} className="rounded-xl px-2 py-2 transition-colors hover:bg-canvas">
                    <p className="text-[12.5px] font-medium text-ink">{item.title}</p>
                    <p className="mt-0.5 text-[11.5px] leading-relaxed text-ink/50">{item.body}</p>
                    <p className="mt-1 font-mono text-[10px] text-ink/30">{item.time}</p>
                  </li>
                ))}
              </ul>
              <p className="border-t border-slate-100 px-2 pb-1 pt-2 text-center text-[10.5px] text-ink/35">
                Sample notifications in mock mode
              </p>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>

        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              type="button"
              className="flex h-10 items-center gap-2 rounded-xl pl-1 pr-2 transition-colors hover:bg-ink/5"
            >
              <Avatar name={user?.name || "Guest"} size="sm" />
              <span className="hidden text-left sm:block">
                <span className="block max-w-[9rem] truncate text-[12.5px] font-medium leading-tight text-ink">
                  {user?.name || "Guest"}
                </span>
                <span className="block font-mono text-[9.5px] uppercase tracking-[0.12em] text-ink/40">
                  {user?.role || "—"}
                </span>
              </span>
              <ChevronDown className="hidden size-3.5 text-ink/35 sm:block" aria-hidden="true" />
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={8}
              className="z-50 w-60 rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-xl data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
            >
              <div className="px-2.5 py-2">
                <p className="text-[12.5px] font-medium text-ink">{user?.name || "Guest"}</p>
                <p className="truncate text-[11.5px] text-ink/45">{user?.email}</p>
                {(user?.company?.trim() || user?.city?.trim()) && (
                  <p className="mt-1 text-[11px] text-ink/40">
                    {[user?.company?.trim(), user?.city?.trim()].filter(Boolean).join(" · ")}
                  </p>
                )}
              </div>
              <DropdownMenu.Separator className="my-1 h-px bg-slate-100" />
              <DropdownMenu.Item
                onSelect={() => navigate({ to: "/ui-kit" })}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] text-ink/70 outline-none transition-colors data-[highlighted]:bg-canvas data-[highlighted]:text-ink"
              >
                <Sparkles className="size-4 text-brand" aria-hidden="true" />
                Component kit
              </DropdownMenu.Item>
              <DropdownMenu.Item
                onSelect={() => navigate({ to: portal.id === "admin" ? "/admin/tickets" : "/app/tickets" })}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] text-ink/70 outline-none transition-colors data-[highlighted]:bg-canvas data-[highlighted]:text-ink"
              >
                <Ticket className="size-4 text-brand" aria-hidden="true" />
                Service tickets
              </DropdownMenu.Item>
              <DropdownMenu.Separator className="my-1 h-px bg-slate-100" />
              <DropdownMenu.Item
                onSelect={handleLogout}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] text-danger outline-none transition-colors data-[highlighted]:bg-red-50"
              >
                <LogOut className="size-4" aria-hidden="true" />
                Sign out
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
    </header>
  );
}