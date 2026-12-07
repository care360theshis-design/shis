import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "@/components/home-page";

export const Route = createFileRoute("/updates/$topic")({
  head: () => ({
    meta: [{ title: "Updates · SHIS" }],
  }),
  component: TopicRoute,
});

function TopicRoute() {
  const { topic } = Route.useParams();
  return <HomePage group="updates" topic={topic} />;
}
