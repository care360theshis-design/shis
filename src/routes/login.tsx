import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "@/components/home-page";
import { ParentPanel } from "@/components/parent-panel";

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>): { role?: "parent" | "staff" } => ({
    role: search.role === "staff" ? "staff" : search.role === "parent" ? "parent" : undefined,
  }),
  head: () => ({
    meta: [{ title: "Login · SHIS" }],
  }),
  component: LoginPage,
});

function LoginPage() {
  const { role } = Route.useSearch();
  return (
    <div className="h-full min-h-0 overflow-hidden">
      <ParentPanel role={role} shell={(body) => <HomePage login={{ role, body }} />} />
    </div>
  );
}
