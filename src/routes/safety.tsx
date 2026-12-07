import { createFileRoute } from "@tanstack/react-router";
import { DataSafety } from "@/components/data-safety";

export const Route = createFileRoute("/safety")({
  head: () => ({
    meta: [{ title: "How SHIS keeps data safe · SHIS" }],
  }),
  component: DataSafety,
});
