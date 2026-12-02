import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

export const Route = createFileRoute("/_authed/app/")({
  ssr: false,
  component: lazyRouteComponent(() => import("@/pages/distributor/Dashboard")),
  head: () => ({ meta: [{ title: "Dashboard · Distributor Portal" }] }),
});