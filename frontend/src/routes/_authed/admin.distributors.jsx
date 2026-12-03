import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

export const Route = createFileRoute("/_authed/admin/distributors")({
  ssr: false,
  component: lazyRouteComponent(() => import("@/pages/admin/Distributors")),
  head: () => ({ meta: [{ title: "Distributors · Admin Console" }] }),
});