import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

export const Route = createFileRoute("/_authed/admin/tickets/$ticketId")({
  ssr: false,
  component: lazyRouteComponent(() => import("@/pages/admin/TicketDetail")),
  head: () => ({ meta: [{ title: "Ticket · Admin Console" }] }),
});