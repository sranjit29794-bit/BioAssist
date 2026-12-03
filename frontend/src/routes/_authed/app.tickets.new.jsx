import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

export const Route = createFileRoute("/_authed/app/tickets/new")({
  ssr: false,
  validateSearch: (search) => ({
    question: typeof search?.question === "string" && search.question ? search.question : undefined,
  }),
  component: lazyRouteComponent(() => import("@/pages/distributor/NewTicket")),
  head: () => ({ meta: [{ title: "New request · Distributor Portal" }] }),
});