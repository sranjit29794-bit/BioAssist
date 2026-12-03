import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

export const Route = createFileRoute("/_authed/admin/")({
  ssr: false,
  component: lazyRouteComponent(() => import("@/pages/admin/Dashboard")),
  head: () => ({ meta: [{ title: "Dashboard · Admin Console" }] }),
});