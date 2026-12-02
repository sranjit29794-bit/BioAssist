import { createFileRoute } from "@tanstack/react-router";
import DistributorLayout from "@/layouts/DistributorLayout";

export const Route = createFileRoute("/_authed/app")({
  ssr: false,
  component: DistributorLayout,
});