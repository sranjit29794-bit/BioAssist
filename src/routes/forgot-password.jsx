import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

export const Route = createFileRoute("/forgot-password")({
  ssr: false,
  component: lazyRouteComponent(
    () => import("@/components/auth/ForgotPasswordPage"),
    "ForgotPasswordPage"
  ),
});