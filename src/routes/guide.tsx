import { createFileRoute, Link } from "@tanstack/react-router";
import { buttonClass, SiteFooter, SiteHeader } from "@/components/site-chrome";

export const Route = createFileRoute("/guide")({
  head: () => ({
    meta: [{ title: "How it works · SHIS" }],
  }),
  component: Guide,
});

function Guide() {
  return (
    <div className="min-h-screen">
      <div className="h-1 bg-teal" />
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 py-10">
        <p className="text-sm text-teal-deep">Care360 · Bal Bharati Public School</p>
        <h1 className="mt-3 font-display text-5xl leading-none font-medium tracking-tight">How it works</h1>
        <div className="mt-6 grid gap-4">
          <section className="rounded-card border border-line bg-card p-5">
            <h2 className="font-display text-2xl">Parents</h2>
            <p className="mt-2 text-sm text-ink-soft">
              Enter the child’s admission number and the last 4 digits of the parent phone. You see only your own
              child’s record and the notices the school has authorized.
            </p>
          </section>
          <section className="rounded-card border border-line bg-card p-5">
            <h2 className="font-display text-2xl">Medical staff</h2>
            <p className="mt-2 text-sm text-ink-soft">
              Log in to the medical room, record a visit, then authorize the notice. Parents do not see it until
              you do.
            </p>
          </section>
          <p className="text-sm text-muted">A notice is not a diagnosis. A pattern is not an outbreak.</p>
          <div className="flex gap-3">
            <Link to="/" className={buttonClass("primary")}>Parent log in</Link>
            <Link to="/console" className={buttonClass("quiet")}>Staff log in</Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
