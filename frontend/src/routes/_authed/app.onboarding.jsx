import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

export const Route = createFileRoute("/_authed/app/onboarding")({
  ssr: false,
  component: lazyRouteComponent(() => import("@/pages/distributor/Onboarding")),
  head: () => ({ meta: [{ title: "Onboarding · Distributor Portal" }] }),
});