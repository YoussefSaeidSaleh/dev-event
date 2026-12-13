import { SeverityNumber } from "@opentelemetry/api";
import { OTLPLogExporter } from "@opentelemetry/exporter-logs-otlp-http";
import { resourceFromAttributes } from "@opentelemetry/resources";
import {
  BatchLogRecordProcessor,
  LoggerProvider,
} from "@opentelemetry/sdk-logs";

type PostHogLogger = {
  info: (
    body: string,
    attributes?: Record<string, string | number | boolean>,
  ) => void;
  warn: (
    body: string,
    attributes?: Record<string, string | number | boolean>,
  ) => void;
  error: (
    body: string,
    attributes?: Record<string, string | number | boolean>,
  ) => void;
};

const SERVICE_NAME = "dev-event-platform";

let loggerProvider: LoggerProvider | undefined;
let logger: PostHogLogger | undefined;

/**
 * Creates a dedicated PostHog logs exporter (server-side only). Only lines
 * emitted through the returned logger are exported; the app's existing
 * console output is untouched and is NOT sent to PostHog.
 *
 * Never throws and never waits on delivery, so a missing config or a slow
 * PostHog host cannot affect app boot.
 */
export function setupPostHogLogs(): PostHogLogger | undefined {
  if (logger) return logger;

  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST;

  if (!token || !host) {
    if (process.env.NODE_ENV !== "production") {
      const missing = !token
        ? "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN"
        : "NEXT_PUBLIC_POSTHOG_HOST";
      console.warn(
        `${missing} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${missing} is configured`,
      );
    }
    return undefined;
  }

  try {
    loggerProvider = new LoggerProvider({
      resource: resourceFromAttributes({
        "service.name": SERVICE_NAME,
        "deployment.environment": process.env.NODE_ENV ?? "development",
      }),
      processors: [
        new BatchLogRecordProcessor({
          exporter: new OTLPLogExporter({
            url: `${host.replace(/\/+$/, "")}/i/v1/logs`,
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
          }),
        }),
      ],
    });

    // Take the logger from the provider we built, not the global logs API.
    const otelLogger = loggerProvider.getLogger(`${SERVICE_NAME}-posthog`);
    const emit =
      (severityNumber: SeverityNumber, severityText: string) =>
      (
        body: string,
        attributes?: Record<string, string | number | boolean>,
      ) => {
        try {
          otelLogger.emit({ body, severityNumber, severityText, attributes });
        } catch {
          // Logging must never break the app.
        }
      };

    logger = {
      info: emit(SeverityNumber.INFO, "INFO"),
      warn: emit(SeverityNumber.WARN, "WARN"),
      error: emit(SeverityNumber.ERROR, "ERROR"),
    };

    // Flush only at shutdown, with a bounded wait; never block boot.
    const flushOnShutdown = () => {
      const provider = loggerProvider;
      if (!provider) return;
      void Promise.race([
        provider.shutdown(),
        new Promise((resolve) => setTimeout(resolve, 3000)),
      ]).catch(() => {});
    };
    process.once("SIGTERM", flushOnShutdown);
    process.once("SIGINT", flushOnShutdown);

    return logger;
  } catch {
    return undefined;
  }
}

export function getPostHogLogger(): PostHogLogger | undefined {
  return logger;
}
