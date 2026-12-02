import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

export const Route = createFileRoute("/mfa")({
  ssr: false,
  component: lazyRouteComponent(() => import("@/components/auth/MfaPage"), "MfaPage"),
});