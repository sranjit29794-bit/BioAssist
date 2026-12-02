import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

export const Route = createFileRoute("/_authed/admin/knowledge")({
  ssr: false,
  component: lazyRouteComponent(() => import("@/pages/admin/Knowledge")),
  head: () => ({ meta: [{ title: "Knowledge Base · Admin Console" }] }),
});