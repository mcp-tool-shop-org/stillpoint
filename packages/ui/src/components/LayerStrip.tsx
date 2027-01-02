import type { AmbientSound } from "../lib/api.js";
import {
  formatPanValueText,
  formatPercentValueText,
  isPanCenterResetKey,
} from "../lib/slider-a11y.js";

interface Props {
  sound: AmbientSound | undefined;
  playbackId: string;
  volume: number;
  pan: number;
  tone: number;
  muted: boolean;
  solo: boolean;
  showSpatialControls: boolean;
  onVolumeChange: (playbackId: string, level: number) => void;
  onPanChange: (playbackId: string, pan: number) => void;
  onPanReset?: (soundName: string) => void;
  onToneChange: (playbackId: string, tone: number) => void;
  onMute: (playbackId: string, currentVolume: number) => void;
  onSolo: (playbackId: string) => void;
  onRemove: (playbackId: string) => void;
}

function formatPan(pan: number): string {
  const pct = Math.round(pan * 100);
  if (Math.abs(pct) <= 3) return "C";
  return pct < 0 ? `L${Math.abs(pct)}` : `R${pct}`;
}

export function LayerStrip({
  sound,
  playbackId,
  volume,
  pan,
  tone,
  muted,
  solo,
  showSpatialControls,
  onVolumeChange,
  onPanChange,
  onPanReset,
  onToneChange,
  onMute,
  onSolo,
  onRemove,
}: Props) {
  const label = sound?.name ?? "Unknown sound";
  const volPct = Math.round(volume * 100);
  const panPct = Math.round(pan * 100);
  const tonePct = Math.round(tone * 100);

  return (
    <div
      className={`layer-strip${muted ? " layer-strip--muted" : ""}${solo ? " layer-strip--solo" : ""}`}
      data-playback-id={playbackId}
    >
      <div className="layer-info">
        <div className="layer-name-row">
          <span
            className={`layer-playing-dot${muted ? " layer-playing-dot--muted" : ""}`}
            aria-hidden="true"
          />
          <span className="layer-name">{label}</span>
        </div>
        <span className="layer-category">{sound?.category ?? "Ambient"}</span>
      </div>

      <div className={`layer-controls${showSpatialControls ? " layer-controls--full" : ""}`}>
        <label className="layer-slider-group">
          <span className="layer-slider-meta">
            <span>Vol</span>
            <span className="layer-slider-val">{volPct}%</span>
          </span>
          <input
            type="range"
            className="layer-fader"
            min={0}
            max={100}
            value={volPct}
            onChange={(e) => onVolumeChange(playbackId, Number(e.target.value) / 100)}
            aria-label={`Volume for ${label}`}
            aria-valuetext={formatPercentValueText(volPct, { muted })}
          />
        </label>

        {showSpatialControls && (
          <>
            <label className="layer-slider-group">
              <span className="layer-slider-meta">
                <span>Pan</span>
                <span className="layer-slider-val">{formatPan(pan)}</span>
              </span>
              <input
                type="range"
                className="layer-fader layer-fader--pan"
                min={-100}
                max={100}
                value={panPct}
                title="Double-click or press 0 / Enter to center (C)"
                onDoubleClick={() => {
                  onPanChange(playbackId, 0);
                  onPanReset?.(label);
                }}
                onKeyDown={(e) => {
                  if (isPanCenterResetKey(e)) {
                    e.preventDefault();
                    onPanChange(playbackId, 0);
                    onPanReset?.(label);
                  }
                }}
                onChange={(e) => {
                  const raw = Number(e.target.value);
                  onPanChange(playbackId, Math.abs(raw) <= 4 ? 0 : raw / 100);
                }}
                aria-label={`Stereo pan for ${label}`}
                aria-valuetext={formatPanValueText(pan)}
              />
            </label>

            <label className="layer-slider-group">
              <span className="layer-slider-meta">
                <span>Tone</span>
                <span className="layer-slider-val">{tonePct}%</span>
              </span>
              <input
                type="range"
                className="layer-fader layer-fader--tone"
                min={0}
                max={100}
                value={tonePct}
                onChange={(e) => onToneChange(playbackId, Number(e.target.value) / 100)}
                aria-label={`Tone warmth for ${label}`}
                aria-valuetext={formatPercentValueText(tonePct, { suffix: "warmth" })}
              />
            </label>
          </>
        )}
      </div>

      <div className="layer-actions">
        {showSpatialControls && (
          <button
            type="button"
            className={`layer-solo${solo ? " layer-solo--active" : ""}`}
            onClick={() => onSolo(playbackId)}
            title={solo ? "Unsolo layer" : "Solo layer"}
            aria-label={solo ? `Unsolo ${label}` : `Solo ${label}`}
            aria-pressed={solo}
          >
            S
          </button>
        )}

        <button
          type="button"
          className={`layer-mute${muted ? " layer-mute--muted" : ""}`}
          onClick={() => onMute(playbackId, volume)}
          title={muted ? "Unmute layer" : "Mute layer"}
          aria-label={muted ? `Unmute ${label}` : `Mute ${label}`}
          aria-pressed={muted}
        >
          M
        </button>

        <span className="layer-action-divider" aria-hidden="true" />

        <button
          type="button"
          className="layer-remove"
          data-layer-remove={playbackId}
          onClick={() => onRemove(playbackId)}
          title={`Remove ${label}`}
          aria-label={`Remove ${label}`}
        >
          ×
        </button>
      </div>
    </div>
  );
}
