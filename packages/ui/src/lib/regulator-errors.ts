export interface RegulatorError {
  code: string;
  message: string;
}

export const CONNECTION_LOST_ERROR: RegulatorError = {
  code: "connection_lost",
  message: "Lost connection to local server — switched to WebAudio mode.",
};

export function extractErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message.trim().length > 0) {
    return err.message.trim();
  }
  if (typeof err === "string" && err.trim().length > 0) {
    return err.trim();
  }
  return fallback;
}

export function createRegulatorError(
  code: string,
  err: unknown,
  fallback: string,
): RegulatorError {
  return {
    code,
    message: extractErrorMessage(err, fallback),
  };
}
