import { useState, useEffect, useRef } from "react";

interface Props {
  error: { code: string; message: string } | null;
  onDismissFocus?: () => void;
}

export function ErrorBanner({ error, onDismissFocus }: Props) {
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);
  const bannerRef = useRef<HTMLDivElement | null>(null);
  const errorKey = error ? `${error.code}:${error.message}` : null;

  useEffect(() => {
    setDismissedKey(null);
  }, [errorKey]);

  if (!error || errorKey === dismissedKey) return null;

  const handleDismiss = () => {
    const hadFocus = Boolean(bannerRef.current?.contains(document.activeElement));
    setDismissedKey(errorKey);
    if (hadFocus) {
      if (onDismissFocus) {
        onDismissFocus();
      } else {
        document.getElementById("sp-main")?.focus();
      }
    }
  };

  return (
    <div ref={bannerRef} className="error-banner" role="alert">
      <span className="error-message">{error.message}</span>
      <span className="error-code">{error.code}</span>
      <div className="error-actions">
        {error.code === "connection_lost" && (
          <button
            type="button"
            className="error-retry"
            onClick={() => window.location.reload()}
            aria-label="Retry connection"
          >
            Retry
          </button>
        )}
        <button
          type="button"
          className="error-dismiss"
          onClick={handleDismiss}
          aria-label="Dismiss error"
        >
          ×
        </button>
      </div>
    </div>
  );
}
