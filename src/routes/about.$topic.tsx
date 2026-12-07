import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "@/components/home-page";

export const Route = createFileRoute("/about/$topic")({
  head: () => ({
    meta: [{ title: "About SHIS · SHIS" }],
  }),
  component: TopicRoute,
});

function TopicRoute() {
  const { topic } = Route.useParams();
  return <HomePage group="about" topic={topic} />;
}
