import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

export const Route = createFileRoute("/_authed/app/documents")({
  ssr: false,
  component: lazyRouteComponent(() => import("@/pages/distributor/Documents")),
  head: () => ({ meta: [{ title: "Documents · Distributor Portal" }] }),
});