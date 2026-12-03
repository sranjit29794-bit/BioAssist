import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

export const Route = createFileRoute("/_authed/app/tickets/$ticketId")({
  ssr: false,
  component: lazyRouteComponent(() => import("@/pages/distributor/TicketDetail")),
  head: () => ({ meta: [{ title: "Service request · Distributor Portal" }] }),
});