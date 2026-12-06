import { createFileRoute } from "@tanstack/react-router";
import { ParentGuide } from "@/components/parent-guide";

export const Route = createFileRoute("/guide")({
  head: () => ({
    meta: [{ title: "Portal preview · SHIS" }],
  }),
  component: ParentGuide,
});
