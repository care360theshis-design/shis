import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "@/components/home-page";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [{ title: "Log in · SHIS" }],
  }),
  component: () => <HomePage start="parents" />,
});
