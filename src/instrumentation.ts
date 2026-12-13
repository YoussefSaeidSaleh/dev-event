export async function register() {
  // PostHog log export is Node-only; skip the edge runtime.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { setupPostHogLogs } = await import("./lib/posthog-logs");
    const logger = setupPostHogLogs();

    logger?.info("server_started", {
      node_env: process.env.NODE_ENV ?? "development",
      next_runtime: "nodejs",
    });
  }
}
