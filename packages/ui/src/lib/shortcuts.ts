export type ShortcutMode = "off" | "modifier" | "single";
export type ShortcutAction = "toggle-play" | "stop-all" | "toggle-master-mute" | null;

export const SHORTCUT_MODE_STORAGE_KEY = "stillpoint:shortcuts-mode";
export const DEFAULT_SHORTCUT_MODE: ShortcutMode = "modifier";

export interface ShortcutTargetLike {
  tagName?: string;
  isContentEditable?: boolean;
  getAttribute?: (name: string) => string | null;
  closest?: (selector: string) => unknown;
}

export interface ShortcutKeyEvent {
  key: string;
  code?: string;
  altKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  defaultPrevented?: boolean;
  isComposing?: boolean;
  target?: EventTarget | ShortcutTargetLike | null;
}

const INTERACTIVE_TAGS = new Set([
  "INPUT",
  "TEXTAREA",
  "SELECT",
  "BUTTON",
  "A",
  "SUMMARY",
  "OPTION",
]);

const INTERACTIVE_ROLES = new Set([
  "button",
  "link",
  "menuitem",
  "option",
  "radio",
  "checkbox",
  "switch",
  "slider",
  "tab",
  "textbox",
  "combobox",
  "spinbutton",
]);

const INTERACTIVE_SELECTOR =
  'input, textarea, select, button, a, summary, [contenteditable="true"], [role="button"], [role="link"], [role="slider"], [role="switch"], [role="checkbox"], [role="radio"], [role="textbox"], [role="combobox"]';

export function readShortcutMode(
  storage?: Pick<Storage, "getItem"> | null,
): ShortcutMode {
  const store =
    storage !== undefined
      ? storage
      : typeof window !== "undefined"
        ? window.localStorage
        : null;
  if (!store) return DEFAULT_SHORTCUT_MODE;
  try {
    const raw = store.getItem(SHORTCUT_MODE_STORAGE_KEY);
    if (raw === "off" || raw === "modifier" || raw === "single") {
      return raw;
    }
  } catch {
    // Ignore storage access errors
  }
  return DEFAULT_SHORTCUT_MODE;
}

export function writeShortcutMode(
  mode: ShortcutMode,
  storage?: Pick<Storage, "setItem"> | null,
): void {
  const store =
    storage !== undefined
      ? storage
      : typeof window !== "undefined"
        ? window.localStorage
        : null;
  if (!store) return;
  try {
    store.setItem(SHORTCUT_MODE_STORAGE_KEY, mode);
  } catch {
    // Ignore storage access errors
  }
}

export function isEditableOrInteractiveTarget(
  target: EventTarget | ShortcutTargetLike | null | undefined,
): boolean {
  if (!target || typeof target !== "object") return false;
  const el = target as ShortcutTargetLike;
  const tag = typeof el.tagName === "string" ? el.tagName.toUpperCase() : "";
  if (INTERACTIVE_TAGS.has(tag)) return true;
  if (el.isContentEditable) return true;
  const role = typeof el.getAttribute === "function" ? el.getAttribute("role") : null;
  if (role && INTERACTIVE_ROLES.has(role.toLowerCase())) return true;
  if (typeof el.closest === "function" && el.closest(INTERACTIVE_SELECTOR)) return true;
  return false;
}

export function resolveShortcutAction(
  event: ShortcutKeyEvent,
  options: {
    shortcutMode: ShortcutMode;
    audioMode: "browser" | "server";
    layerCount: number;
  },
): ShortcutAction {
  const { shortcutMode, audioMode, layerCount } = options;
  if (shortcutMode === "off") return null;
  if (event.defaultPrevented || event.isComposing) return null;
  if (isEditableOrInteractiveTarget(event.target)) return null;

  const alt = Boolean(event.altKey);
  const ctrl = Boolean(event.ctrlKey);
  const meta = Boolean(event.metaKey);
  const shift = Boolean(event.shiftKey);

  // Escape is a non-character key: stop all when unmodified and active
  if (event.key === "Escape") {
    if (!alt && !ctrl && !meta && !shift && layerCount > 0) {
      return "stop-all";
    }
    return null;
  }

  // Enforce modifier requirements so speech-input or browser combos never trigger accidentally
  const modifiersMatch =
    shortcutMode === "modifier"
      ? alt && shift && !ctrl && !meta
      : !alt && !ctrl && !meta && !shift;

  if (!modifiersMatch) return null;

  const isSpace = event.key === " " || event.code === "Space";
  if (isSpace) {
    if (audioMode === "browser") return "toggle-play";
    return layerCount > 0 ? "stop-all" : null;
  }

  const isMuteKey =
    event.key === "m" || event.key === "M" || event.code === "KeyM";
  if (isMuteKey && audioMode === "browser") {
    return "toggle-master-mute";
  }

  return null;
}
