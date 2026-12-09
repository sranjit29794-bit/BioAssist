import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

export const Route = createFileRoute("/_authed/app/chat")({
  ssr: false,
  validateSearch: (search) => ({
    q: typeof search?.q === "string" && search.q ? search.q : undefined,
    product_id: typeof search?.product_id === "string" && search.product_id ? search.product_id : undefined,
  }),
  component: lazyRouteComponent(() => import("@/pages/distributor/Chat")),
  head: () => ({ meta: [{ title: "AI Assistant · Distributor Portal" }] }),
});