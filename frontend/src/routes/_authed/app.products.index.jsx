import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

export const Route = createFileRoute("/_authed/app/products/")({
  ssr: false,
  component: lazyRouteComponent(() => import("@/pages/distributor/Products")),
  head: () => ({ meta: [{ title: "Products · Distributor Portal" }] }),
});