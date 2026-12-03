import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { DefaultCatchBoundary } from "@/components/DefaultCatchBoundary";
import { readSession } from "@/lib/session";

export const Route = createFileRoute("/_authed")({
  ssr: false,
  beforeLoad: ({ location }) => {
    if (location.pathname === "/portal-login") return;
    const session = readSession();
    if (!session?.token) {
      throw redirect({ to: "/login", replace: true });
    }
  },
  errorComponent: DefaultCatchBoundary,
  component: AuthedLayout,
});

function AuthedLayout() {
  return <Outlet />;
}