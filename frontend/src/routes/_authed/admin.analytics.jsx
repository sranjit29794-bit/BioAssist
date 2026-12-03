import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

export const Route = createFileRoute("/_authed/admin/analytics")({
  ssr: false,
  component: lazyRouteComponent(() => import("@/pages/admin/Analytics")),
  head: () => ({ meta: [{ title: "Analytics · Admin Console" }] }),
});