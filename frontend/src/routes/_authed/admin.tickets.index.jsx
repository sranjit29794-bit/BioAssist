import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

export const Route = createFileRoute("/_authed/admin/tickets/")({
  ssr: false,
  component: lazyRouteComponent(() => import("@/pages/admin/Tickets")),
  head: () => ({ meta: [{ title: "Tickets · Admin Console" }] }),
});