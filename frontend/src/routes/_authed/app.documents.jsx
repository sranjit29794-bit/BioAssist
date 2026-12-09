import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

export const Route = createFileRoute("/_authed/app/documents")({
  ssr: false,
  validateSearch: (search) => ({
    type: typeof search?.type === "string" && search.type ? search.type : undefined,
  }),
  component: lazyRouteComponent(() => import("@/pages/distributor/Documents")),
  head: () => ({ meta: [{ title: "Documents · Distributor Portal" }] }),
});
