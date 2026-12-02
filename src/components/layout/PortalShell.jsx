import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { LogOut } from "lucide-react";
import CommandPalette from "@/components/kit/CommandPalette";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import PageTransition from "@/components/layout/PageTransition";
import Sidebar from "@/components/layout/Sidebar";
import Topbar from "@/components/layout/Topbar";
import { useAuth } from "@/context/AuthContext";

export default function PortalShell({ portal, nav, children }) {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const storageKey = `bioassist.sidebar.${portal.id}`;

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(storageKey) === "1");
    } catch {
      setCollapsed(false);
    }
  }, [storageKey]);

  const toggleSidebar = () => {
    setCollapsed((value) => {
      try {
        window.localStorage.setItem(storageKey, value ? "0" : "1");
      } catch {
        /* storage unavailable */
      }
      return !value;
    });
  };

  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const paletteItems = [
    ...nav.map((item) => ({
      id: item.to,
      group: portal.name,
      label: item.label,
      icon: item.icon,
      onSelect: () => navigate({ to: item.to }),
    })),
    {
      id: "ui-kit",
      group: "Developer",
      label: "Component kit",
      icon: null,
      hint: "/ui-kit",
      onSelect: () => navigate({ to: "/ui-kit" }),
    },
    {
      id: "sign-out",
      group: "Account",
      label: "Sign out",
      icon: LogOut,
      onSelect: async () => {
        await logout();
        navigate({ to: "/portal-login", replace: true });
      },
    },
  ];

  return (
    <div className="flex min-h-screen bg-canvas">
      <Sidebar portal={portal} nav={nav} collapsed={collapsed} onToggle={toggleSidebar} />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar portal={portal} onOpenPalette={() => setPaletteOpen(true)} onOpenNav={() => setMobileOpen(true)} />
        <main className="flex-1">
          <div className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <PageTransition>{children}</PageTransition>
          </div>
        </main>
        <Footer />
      </div>

      <MobileNav open={mobileOpen} onOpenChange={setMobileOpen} portal={portal} nav={nav} />
      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        items={paletteItems}
        placeholder={`Search ${portal.name.toLowerCase()}…`}
      />
    </div>
  );
}