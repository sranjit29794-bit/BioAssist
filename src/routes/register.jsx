import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

export const Route = createFileRoute("/register")({
  ssr: false,
  component: lazyRouteComponent(() => import("@/components/auth/RegisterPage"), "RegisterPage"),
});