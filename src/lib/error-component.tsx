import type { ErrorComponentProps } from "@tanstack/react-router";
import { TriangleAlert } from "lucide-react";

const FALLBACK_MESSAGE = "An unexpected error occurred. Try reloading the page.";

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string" && error) return error;
  return FALLBACK_MESSAGE;
}

export function AppErrorComponent({ error }: ErrorComponentProps) {
  return (
    <main
      className={
        "flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center " +
        "bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50"
      }
    >
      <span className="text-red-500" aria-hidden="true">
        <TriangleAlert className="size-10" strokeWidth={2} />
      </span>
      <h1 className="text-lg font-semibold">Something went wrong</h1>
      <p className="max-w-md text-sm break-words text-zinc-500 dark:text-zinc-400">
        {errorMessage(error)}
      </p>
      <a href="/" className="text-sm font-semibold underline">Back to the home page</a>
    </main>
  );
}

/** Shown for an address the site does not have, so a visitor always has a way back. */
export function AppNotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#f6f3ea] px-6 text-center text-[#12211c]">
      <p className="text-sm font-semibold tracking-wide text-[#1e4d3a]">SHIS · School Health Intelligence System</p>
      <h1 className="font-display text-3xl">This page is not here</h1>
      <p className="max-w-md text-sm text-[#3d5c4a]">The link may be old or typed wrongly. यह पृष्ठ नहीं मिला।</p>
      <nav className="mt-2 flex flex-wrap justify-center gap-2 text-sm font-semibold">
        <a href="/" className="rounded-full bg-[#1e4d3a] px-4 py-2 text-white">Home</a>
        <a href="/login?role=parent" className="rounded-full border border-[#1e4d3a] px-4 py-2 text-[#1e4d3a]">Parent log in</a>
        <a href="/login?role=staff" className="rounded-full border border-[#1e4d3a] px-4 py-2 text-[#1e4d3a]">Staff log in</a>
      </nav>
    </main>
  );
}
