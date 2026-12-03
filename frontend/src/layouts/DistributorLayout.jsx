import { Outlet } from "@tanstack/react-router";
import PortalShell from "@/components/layout/PortalShell";
import RequireRole from "@/components/layout/RequireRole";
import { DISTRIBUTOR_NAV, PORTALS } from "@/lib/navigation";

export default function DistributorLayout() {
  return (
    <RequireRole role="DISTRIBUTOR">
      <PortalShell portal={PORTALS.distributor} nav={DISTRIBUTOR_NAV}>
        <Outlet />
      </PortalShell>
    </RequireRole>
  );
}