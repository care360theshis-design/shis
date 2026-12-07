import { createFileRoute } from "@tanstack/react-router";
import { EmergencyCardPage } from "@/components/emergency-card";

export const Route = createFileRoute("/card/$id")({
  head: () => ({
    meta: [{ title: "Emergency card · SHIS" }, { name: "robots", content: "noindex" }],
  }),
  component: CardRoute,
});

function CardRoute() {
  const { id } = Route.useParams();
  return <EmergencyCardPage studentSchoolId={id} />;
}
