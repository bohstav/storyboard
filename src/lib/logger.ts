type LogLevel = "info" | "warn" | "error";

interface LogEntry {
  level: LogLevel;
  message: string;
  timestamp: string;
  component?: string;
  [key: string]: unknown;
}

function emit(entry: LogEntry) {
  const out = entry.level === "error" ? console.error : console.log;
  out(JSON.stringify(entry));
}

export function createLogger(component: string) {
  return {
    info(message: string, context?: Record<string, unknown>) {
      emit({ level: "info", message, timestamp: new Date().toISOString(), component, ...context });
    },
    warn(message: string, context?: Record<string, unknown>) {
      emit({ level: "warn", message, timestamp: new Date().toISOString(), component, ...context });
    },
    error(message: string, error?: unknown, context?: Record<string, unknown>) {
      const errInfo =
        error instanceof Error
          ? { errorMessage: error.message, errorStack: error.stack }
          : error != null
            ? { errorMessage: String(error) }
            : {};
      emit({ level: "error", message, timestamp: new Date().toISOString(), component, ...errInfo, ...context });
    },
  };
}
