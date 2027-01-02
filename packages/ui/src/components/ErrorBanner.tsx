import { useState, useEffect } from "react";

interface Props {
  error: { code: string; message: string } | null;
}

export function ErrorBanner({ error }: Props) {
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);
  const errorKey = error ? `${error.code}:${error.message}` : null;

  useEffect(() => {
    setDismissedKey(null);
  }, [errorKey]);

  if (!error || errorKey === dismissedKey) return null;

  return (
    <div className="error-banner" role="alert">
      <span className="error-message">{error.message}</span>
      <span className="error-code">{error.code}</span>
      <div className="error-actions">
        {error.code === "connection_lost" && (
          <button
            className="error-retry"
            onClick={() => window.location.reload()}
            aria-label="Retry connection"
          >
            Retry
          </button>
        )}
        <button
          className="error-dismiss"
          onClick={() => setDismissedKey(errorKey)}
          aria-label="Dismiss error"
        >
          ×
        </button>
      </div>
    </div>
  );
}
