import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { setupRouterSsrQueryIntegration } from "@tanstack/react-router-ssr-query";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
  });

  // Data that route loaders prefetch on the server (catalog, promotions, hero
  // settings) is sent to the browser with the HTML, so the first render already
  // has it and the client doesn't refetch or flash "Loading menu…".
  setupRouterSsrQueryIntegration({ router, queryClient });

  return router;
};
