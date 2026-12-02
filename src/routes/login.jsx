import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

export const Route = createFileRoute("/login")({
  ssr: false,
  component: lazyRouteComponent(() => import("@/components/auth/LoginPage"), "LoginPage"),
});