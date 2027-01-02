import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_SHORTCUT_MODE,
  SHORTCUT_MODE_STORAGE_KEY,
  isEditableOrInteractiveTarget,
  readShortcutMode,
  resolveShortcutAction,
  writeShortcutMode,
} from "../src/lib/shortcuts.ts";

describe("stillpoint accessible keyboard shortcuts (2f84c0f6)", () => {
  it("defaults to modifier mode (Alt+Shift) to prevent accidental speech-input single-key triggers", () => {
    assert.equal(DEFAULT_SHORTCUT_MODE, "modifier");
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
    };

    assert.equal(readShortcutMode(storage), "modifier");
    writeShortcutMode("off", storage);
    assert.equal(store.get(SHORTCUT_MODE_STORAGE_KEY), "off");
    assert.equal(readShortcutMode(storage), "off");
    writeShortcutMode("single", storage);
    assert.equal(readShortcutMode(storage), "single");
    store.set(SHORTCUT_MODE_STORAGE_KEY, "invalid");
    assert.equal(readShortcutMode(storage), "modifier");
    assert.equal(readShortcutMode(null), "modifier");

    // Storage errors degrade cleanly
    const throwingStorage = {
      getItem: () => { throw new Error("blocked"); },
      setItem: () => { throw new Error("blocked"); },
    };
    assert.equal(readShortcutMode(throwingStorage), "modifier");
    assert.doesNotThrow(() => writeShortcutMode("off", throwingStorage));
    assert.doesNotThrow(() => writeShortcutMode("off", null));
  });

  it("blocks unmodified M and Space in modifier mode, and requires Alt+Shift without Ctrl/Meta", () => {
    // Unmodified M / Space ignored in default modifier mode
    assert.equal(
      resolveShortcutAction({ key: "m" }, { shortcutMode: "modifier", audioMode: "browser", layerCount: 1 }),
      null,
    );
    assert.equal(
      resolveShortcutAction({ key: " " }, { shortcutMode: "modifier", audioMode: "browser", layerCount: 1 }),
      null,
    );
    // Alt+Shift+M triggers master mute; Alt+Shift+Space toggles play
    assert.equal(
      resolveShortcutAction(
        { key: "M", code: "KeyM", altKey: true, shiftKey: true },
        { shortcutMode: "modifier", audioMode: "browser", layerCount: 1 },
      ),
      "toggle-master-mute",
    );
    assert.equal(
      resolveShortcutAction(
        { key: " ", code: "Space", altKey: true, shiftKey: true },
        { shortcutMode: "modifier", audioMode: "browser", layerCount: 1 },
      ),
      "toggle-play",
    );
    // Extra Ctrl/Meta modifier is ignored
    assert.equal(
      resolveShortcutAction(
        { key: "M", code: "KeyM", altKey: true, shiftKey: true, ctrlKey: true },
        { shortcutMode: "modifier", audioMode: "browser", layerCount: 1 },
      ),
      null,
    );
    // Escape stops active layers when unmodified
    assert.equal(
      resolveShortcutAction(
        { key: "Escape" },
        { shortcutMode: "modifier", audioMode: "browser", layerCount: 2 },
      ),
      "stop-all",
    );
    assert.equal(
      resolveShortcutAction(
        { key: "Escape", altKey: true },
        { shortcutMode: "modifier", audioMode: "browser", layerCount: 2 },
      ),
      null,
    );
  });

  it("disables all shortcuts in off mode and rejects unintended modifiers in single-key mode", () => {
    assert.equal(
      resolveShortcutAction(
        { key: "m" },
        { shortcutMode: "off", audioMode: "browser", layerCount: 1 },
      ),
      null,
    );
    assert.equal(
      resolveShortcutAction(
        { key: "Escape" },
        { shortcutMode: "off", audioMode: "browser", layerCount: 2 },
      ),
      null,
    );

    // Single-key mode allows unmodified M/Space, rejects Ctrl+M / Meta+M / Alt+M / Shift+M
    assert.equal(
      resolveShortcutAction(
        { key: "m" },
        { shortcutMode: "single", audioMode: "browser", layerCount: 1 },
      ),
      "toggle-master-mute",
    );
    assert.equal(
      resolveShortcutAction(
        { key: "m", ctrlKey: true },
        { shortcutMode: "single", audioMode: "browser", layerCount: 1 },
      ),
      null,
    );
    assert.equal(
      resolveShortcutAction(
        { key: " ", metaKey: true },
        { shortcutMode: "single", audioMode: "browser", layerCount: 1 },
      ),
      null,
    );
    // Server mode maps Space to stop-all only when layers exist, and supports master mute (M)
    assert.equal(
      resolveShortcutAction(
        { key: " " },
        { shortcutMode: "single", audioMode: "server", layerCount: 1 },
      ),
      "stop-all",
    );
    assert.equal(
      resolveShortcutAction(
        { key: " " },
        { shortcutMode: "single", audioMode: "server", layerCount: 0 },
      ),
      null,
    );
    assert.equal(
      resolveShortcutAction(
        { key: "m" },
        { shortcutMode: "single", audioMode: "server", layerCount: 1 },
      ),
      "toggle-master-mute",
    );
  });

  it("ignores interactive/editable targets, defaultPrevented, and IME composition events", () => {
    assert.equal(isEditableOrInteractiveTarget({ tagName: "INPUT" }), true);
    assert.equal(isEditableOrInteractiveTarget({ tagName: "DIV", isContentEditable: true }), true);
    assert.equal(
      isEditableOrInteractiveTarget({ tagName: "SPAN", getAttribute: () => "slider" }),
      true,
    );
    assert.equal(
      isEditableOrInteractiveTarget({ tagName: "SPAN", closest: () => ({}) }),
      true,
    );
    assert.equal(isEditableOrInteractiveTarget({ tagName: "DIV" }), false);
    assert.equal(isEditableOrInteractiveTarget(null), false);

    assert.equal(
      resolveShortcutAction(
        { key: "m", target: { tagName: "INPUT" } },
        { shortcutMode: "single", audioMode: "browser", layerCount: 1 },
      ),
      null,
    );
    assert.equal(
      resolveShortcutAction(
        { key: "m", defaultPrevented: true },
        { shortcutMode: "single", audioMode: "browser", layerCount: 1 },
      ),
      null,
    );
    assert.equal(
      resolveShortcutAction(
        { key: "m", isComposing: true },
        { shortcutMode: "single", audioMode: "browser", layerCount: 1 },
      ),
      null,
    );
  });
});
