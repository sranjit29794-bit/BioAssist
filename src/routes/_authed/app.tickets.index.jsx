import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

export const Route = createFileRoute("/_authed/app/tickets/")({
  ssr: false,
  component: lazyRouteComponent(() => import("@/pages/distributor/Tickets")),
  head: () => ({ meta: [{ title: "Service requests · Distributor Portal" }] }),
});