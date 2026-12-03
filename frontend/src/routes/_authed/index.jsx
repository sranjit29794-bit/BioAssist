import { createFileRoute, redirect } from "@tanstack/react-router";
import { homeForRole, readSession } from "@/lib/session";

export const Route = createFileRoute("/_authed/")({
  ssr: false,
  beforeLoad: () => {
    const session = readSession();
    if (session?.user?.must_change_password) {
      throw redirect({ to: "/change-password", replace: true });
    }
    const role = session?.user?.role;
    throw redirect({ to: role ? homeForRole(role) : "/login" });
  },
});