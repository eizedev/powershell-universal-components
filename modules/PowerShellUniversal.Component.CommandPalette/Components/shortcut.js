const isMac = () => /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent || "");

/** -Shortcut as kbar reads it: "Mod+K" becomes "$mod+k", Cmd on a Mac and Ctrl elsewhere. */
export const toKbar = (shortcut) => shortcut.split("+").map((key) => (key.toLowerCase() === "mod" ? "$mod" : key.length === 1 ? key.toLowerCase() : key)).join("+");

/** kbar always listens for a key. No keyboard has this one, so -NoShortcut names it. */
export const NO_KEY = "F99";

/** The keys as the reader sees them. */
export const keysOf = (shortcut, mac = isMac()) => shortcut.split("+").map((key) => (key.toLowerCase() === "mod" ? (mac ? "⌘" : "Ctrl") : key.length === 1 ? key.toUpperCase() : key));
