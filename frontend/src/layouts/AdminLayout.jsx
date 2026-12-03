import { Outlet } from "@tanstack/react-router";
import PortalShell from "@/components/layout/PortalShell";
import RequireRole from "@/components/layout/RequireRole";
import { ADMIN_NAV, PORTALS } from "@/lib/navigation";

export default function AdminLayout() {
  return (
    <RequireRole role="ADMIN">
      <PortalShell portal={PORTALS.admin} nav={ADMIN_NAV}>
        <Outlet />
      </PortalShell>
    </RequireRole>
  );
}