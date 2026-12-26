import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider, createRouter } from "@tanstack/react-router";
import { LazyMotion, domAnimation } from "motion/react";
import { routeTree } from "./app/router/routeTree.gen";
import { initialLang, loadLang } from "./shared/i18n/lang";
import { Preloader } from "./shared/ui/Preloader";
import "./app/styles/globals.css";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: 1,
      // No refetch (and no loading bar) every time the tab regains focus.
      refetchOnWindowFocus: false,
    },
  },
});

const router = createRouter({
  routeTree,
  context: { queryClient },
  // Keep the reader's place on reload and on back/forward.
  scrollRestoration: true,
  // Load a page's code and data while the pointer rests on its link, so the click opens it at once.
  defaultPreload: "intent",
});

// Yandex.Metrika (its counter is in index.html) counts the page the visitor lands on by itself, but moving to
// another page inside the app does not reload it, so each new page is reported here. Filter or search changes on
// the same page are not counted as new pages.
const METRIKA_ID = 114771893;
let reportedPath = window.location.pathname;
let reportedUrl = window.location.href;
router.subscribe("onResolved", ({ toLocation }) => {
  if (toLocation.pathname === reportedPath) return;
  // The clinic cabinet and the moderation desk are never reported (patients' details).
  if (/^\/(cabinet|moderation)(\/|$)/.test(toLocation.pathname)) return;
  const url = window.location.href;
  const ym = (window as unknown as { ym?: (...args: unknown[]) => void }).ym;
  ym?.(METRIKA_ID, "hit", url, { referer: reportedUrl });
  reportedPath = toLocation.pathname;
  reportedUrl = url;
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

const start = () =>
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      {/* Motion's animation features are loaded once here; components use the light `m` elements. */}
      <LazyMotion features={domAnimation}>
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
        {/* Outside the router, so it is on screen from the very first render, before the page's code has arrived. */}
        <Preloader />
      </LazyMotion>
    </StrictMode>,
  );

// The visitor's language may need its dictionary first (Kazakh, Chinese, German, Turkish); without it the page is English.
loadLang(initialLang()).then(start, start);
