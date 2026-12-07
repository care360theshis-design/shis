import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { AuthProvider } from "@/lib/auth/provider";
import { PreviewHostBridge } from "@/components/preview-host-bridge";
import { GlassCursor } from "@/components/glass-cursor";
import { ClickMark } from "@/components/click-mark";
import { Opening } from "@/components/opening";
import { PrefsApply } from "@/components/prefs-corner";
import { SessionSignOut } from "@/components/session-sign-out";
import { OfflineBanner } from "@/components/offline-banner";
import appCss from "../styles.css?url";

const APP_NAME = "SHIS · School Health Intelligence System";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: APP_NAME },
      {
        name: "description",
        content:
          "Parents hear first. Check a school medical-room notice with a student ID. A person at school authorizes each notice. Not a diagnosis.",
      },
      { name: "theme-color", content: "#0f6e62" },
    ],
    links: [
      { rel: "icon", type: "image/png", href: "/care360-logo.png" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,400;0,9..40,600;0,9..40,700&family=Fraunces:ital,opsz,wght@0,9..144,500;0,9..144,620;1,9..144,500&family=Libre+Baskerville:ital,wght@0,400;0,700;1,400&family=Outfit:wght@400;500;600&display=swap",
      },
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: "/__grok/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/__grok/icon-180.png" },
    ],
  }),
  component: () => (
    <html lang="en" className="h-full antialiased plain-cursor" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body className="h-full">
        <PreviewHostBridge />
        <GlassCursor />
        <ClickMark />
        <Opening />
        <PrefsApply />
        <SessionSignOut />
        <OfflineBanner />
        <AuthProvider>
          <Outlet />
        </AuthProvider>
        <Scripts />
      </body>
    </html>
  ),
});
