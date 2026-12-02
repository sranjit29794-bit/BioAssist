import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

export const Route = createFileRoute("/_authed/app/chat")({
  ssr: false,
  validateSearch: (search) => ({
    q: typeof search?.q === "string" && search.q ? search.q : undefined,
  }),
  component: lazyRouteComponent(() => import("@/pages/distributor/Chat")),
  head: () => ({ meta: [{ title: "AI Assistant · Distributor Portal" }] }),
});