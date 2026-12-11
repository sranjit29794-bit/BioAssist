import { createFileRoute, lazyRouteComponent, redirect } from "@tanstack/react-router";
import { homeForRole, readSession } from "@/lib/session";

export const Route = createFileRoute("/change-password")({
  ssr: false,
  beforeLoad: () => {
    const session = readSession();
    if (!session?.token) {
      throw redirect({ to: "/login", replace: true });
    }
    if (!session?.user?.must_change_password) {
      throw redirect({ to: homeForRole(session?.user?.role), replace: true });
    }
  },
  component: lazyRouteComponent(() => import("@/pages/ChangePassword")),
  head: () => ({ meta: [{ title: "Complete your profile · BioAssist AI" }] }),
});
