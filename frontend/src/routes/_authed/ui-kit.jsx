import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

export const Route = createFileRoute("/_authed/ui-kit")({
  ssr: false,
  component: lazyRouteComponent(() => import("@/pages/UiKit")),
  head: () => ({ meta: [{ title: "Component kit · BioAssist AI" }] }),
});