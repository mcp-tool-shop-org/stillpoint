import { useState, useRef, type KeyboardEvent } from "react";
import type { SoundCatalog } from "../lib/api.js";

interface Props {
  catalog: SoundCatalog;
  activeSoundIds: Set<string>;
  maxReached: boolean;
  onToggle: (soundId: string) => void;
}

export function SoundPicker({ catalog, activeSoundIds, maxReached, onToggle }: Props) {
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [query, setQuery] = useState<string>("");
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const tabs = ["All", ...catalog.categories];
  const q = query.trim().toLowerCase();

  const filtered = catalog.sounds.filter((s) => {
    const catMatch = selectedCategory === "All" || s.category === selectedCategory;
    if (!catMatch) return false;
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      s.category.toLowerCase().includes(q) ||
      (s.tagline?.toLowerCase().includes(q) ?? false)
    );
  });

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft" && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    let nextIdx = idx;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % tabs.length;
    else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = tabs.length - 1;
    setSelectedCategory(tabs[nextIdx]);
    tabRefs.current[nextIdx]?.focus();
  };

  return (
    <section className="sp-browser" aria-label="50-Sound Category Browser">
      <div className="sp-browser-header">
        <div>
          <h2 className="sp-section-title">Sound Browser</h2>
          <p className="sp-section-sub">
            Click any sound to toggle it in your active mix ({catalog.sounds.length} sounds across {catalog.categories.length} categories).
          </p>
        </div>

        <label className="sp-search-wrap">
          <span className="sr-only">Search sounds</span>
          <input
            id="sp-search-input"
            ref={searchInputRef}
            type="search"
            className="sp-search-input"
            placeholder="Search rain, bowl, fan, ocean…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search ambient sounds"
          />
        </label>
      </div>

      <div className="sp-tabs" role="tablist" aria-label="Sound categories">
        {tabs.map((cat, idx) => {
          const selected = selectedCategory === cat;
          const count = cat === "All" ? catalog.sounds.length : (catalog.grouped[cat]?.length ?? 0);
          return (
            <button
              key={cat}
              ref={(el) => { tabRefs.current[idx] = el; }}
              id={`sp-tab-${cat}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls="sp-sound-panel"
              tabIndex={selected ? 0 : -1}
              className={`sp-tab${selected ? " sp-tab--active" : ""}`}
              onClick={() => setSelectedCategory(cat)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              <span>{cat}</span>
              <span className="sp-tab-count">{count}</span>
            </button>
          );
        })}
      </div>

      <div
        id="sp-sound-panel"
        role="tabpanel"
        aria-labelledby={`sp-tab-${selectedCategory}`}
        className="sp-sound-grid"
      >
        {filtered.length === 0 ? (
          <div className="sp-search-empty" role="status">
            <span>No sounds match &ldquo;{query.trim()}&rdquo;.</span>
            <button
              type="button"
              className="sp-clear-search-btn"
              onClick={() => {
                setQuery("");
                setSelectedCategory("All");
                searchInputRef.current?.focus();
              }}
            >
              Clear search
            </button>
          </div>
        ) : (
          filtered.map((s) => {
            const active = activeSoundIds.has(s.id);
            const disabled = !active && maxReached;
            return (
              <button
                key={s.id}
                type="button"
                data-sound-id={s.id}
                className={`sp-sound-pill${active ? " sp-sound-pill--active" : ""}`}
                aria-pressed={active}
                disabled={disabled}
                title={s.tagline ? `${s.name} — ${s.tagline}` : s.name}
                onClick={() => onToggle(s.id)}
              >
                <span className="sp-sound-pill-dot" aria-hidden="true" />
                <span className="sp-sound-pill-name">{s.name}</span>
                {selectedCategory === "All" && (
                  <span className="sp-sound-pill-cat">{s.category}</span>
                )}
              </button>
            );
          })
        )}
      </div>
    </section>
  );
}
