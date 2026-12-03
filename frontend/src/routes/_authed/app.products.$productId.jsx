import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

export const Route = createFileRoute("/_authed/app/products/$productId")({
  ssr: false,
  component: lazyRouteComponent(() => import("@/pages/distributor/ProductDetail")),
  head: () => ({ meta: [{ title: "Product · Distributor Portal" }] }),
});