import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

export const Route = createFileRoute("/_authed/admin/products")({
  ssr: false,
  component: lazyRouteComponent(() => import("@/pages/admin/Products")),
  head: () => ({ meta: [{ title: "Products · Admin Console" }] }),
});