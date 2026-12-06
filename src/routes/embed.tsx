import { createFileRoute } from "@tanstack/react-router";
import { ParentPanel } from "@/components/parent-panel";

export const Route = createFileRoute("/embed")({
  head: () => ({
    meta: [{ title: "Notices · SHIS" }],
  }),
  component: EmbedDoor,
});

function EmbedDoor() {
  return (
    <main className="h-full min-h-0 overflow-hidden bg-gradient-to-br from-sky-400 via-fuchsia-400 to-amber-300">
      <ParentPanel embedded />
    </main>
  );
}
