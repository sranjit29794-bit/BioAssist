import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authed/portal-login")({
  ssr: false,
  beforeLoad: () => {
    throw redirect({ to: "/login", replace: true });
  },
});