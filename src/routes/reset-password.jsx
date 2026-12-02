import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

export const Route = createFileRoute("/reset-password")({
  ssr: false,
  component: lazyRouteComponent(
    () => import("@/components/auth/ResetPasswordPage"),
    "ResetPasswordPage"
  ),
});