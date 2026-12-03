import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

export const Route = createFileRoute("/login")({
  ssr: false,
  component: lazyRouteComponent(() => import("@/pages/Login")),
  head: () => ({ meta: [{ title: "Sign in · BioAssist AI" }] }),
});