import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

export const Route = createFileRoute("/_authed/forbidden")({
  ssr: false,
  component: lazyRouteComponent(() => import("@/pages/Forbidden")),
  head: () => ({ meta: [{ title: "Access denied · BioAssist AI" }] }),
});