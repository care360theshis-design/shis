import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "@/components/home-page";

export const Route = createFileRoute("/health/$topic")({
  head: () => ({
    meta: [{ title: "Health corner · SHIS" }],
  }),
  component: TopicRoute,
});

function TopicRoute() {
  const { topic } = Route.useParams();
  return <HomePage group="health" topic={topic} />;
}
