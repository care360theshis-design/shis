import { createFileRoute } from "@tanstack/react-router";
import { AdminDesk } from "@/components/admin-desk";

export const Route = createFileRoute("/console")({
  head: () => ({
    meta: [{ title: "Medical room · SHIS" }],
  }),
  component: AdminDesk,
});
