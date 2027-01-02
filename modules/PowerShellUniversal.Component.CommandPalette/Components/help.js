/*
 * The help, which ? in the empty field opens: the app's shortcuts, what the reader can search, the keys of the palette,
 * and the entries the app marked with -InHelp. Each part is a page of its own, and one with many entries is a single line
 * on the first page.
 */
import { fill } from "../../../shared/js/labels.js";
import { stillFits } from "./entries.js";
import { stepEntry } from "./view.js";

/** The first page. The others have the name of their part. */
export const HELP = "help";

/** What a reader types to find a part, besides its heading. */
const WORDS = { [HELP]: ["help"], shortcuts: ["shortcuts", "shortcut", "hotkeys", "keybindings", "bindings", "keyboard"], keys: ["keys", "keybindings", "keyboard"] };

/** An own entry in the help. `of` is the entry itself: one can stand in two parts. */
const inPart = (part, entry) => ({ ...entry, id: `help/${part}/${entry.id}`, of: entry });

const keyEntry = (name, text, shortcut, alternatives = false) => stepEntry("key", `help/keys/${name}`, text, { shortcut, alternatives });

function keysOfPalette({ shortcut = "Mod+K", noShortcut, closeOnNewTab }, hasDetails, labels) {
    return [
        !noShortcut && keyEntry("open", labels.keyOpen, [shortcut]),
        keyEntry("move", labels.keyMove, ["↑", "↓"], true),
        keyEntry("choose", labels.keyChoose, ["↵"]),
        keyEntry("newTab", closeOnNewTab ? labels.keyNewTabClose : labels.keyNewTab, ["Mod+↵"]),
        keyEntry("into", labels.keyInto, ["→", "←"], true),
        hasDetails && keyEntry("scroll", labels.keyScroll, ["PgUp", "PgDn"], true),
        keyEntry("close", labels.keyClose, ["Esc"]),
        keyEntry("help", labels.keyHelp, ["?"])
    ].filter(Boolean);
}

/**
 * The parts of the help that have something to show.
 * @param {{ palette: object, sources: object[], own: object[], hasDetails: boolean, labels: Record<string, string> }} given
 *   own: the app's own entries
 * @returns {{ name: string, heading: string, rows: object[] }[]}
 */
export function helpParts({ palette, sources, own, hasDetails, labels }) {
    const searched = palette.oneSource ? [] : sources;
    return [
        // what a reader looks up most often stands first
        { name: "shortcuts", heading: labels.helpShortcuts, rows: own.filter((entry) => entry.shortcut.length).map((entry) => inPart("shortcuts", entry)) },
        { name: "sources", heading: labels.helpSources, rows: searched.map((source) => stepEntry("source", `help/sources/${source.name}`, source.name, { target: source.name, description: source.description ?? "", item: { icon: source.icon }, shortcut: source.prefix ? [`${source.prefix}:`] : [] })) },
        { name: "keys", heading: labels.helpKeys, rows: keysOfPalette(palette, hasDetails, labels) },
        { name: "more", heading: labels.helpMore, rows: own.filter((entry) => entry.item.inHelp).map((entry) => inPart("more", entry)) }
    ].filter((part) => part.rows.length);
}

/** The line that opens a part. */
const pageEntry = (name, text, description) => stepEntry("page", `help/${name}`, text, { page: name, description, hasItems: true });

function folded({ name, heading, rows }, labels) {
    const first = rows.slice(0, 3).map((row) => row.text).join(", ");
    return pageEntry(name, heading, rows.length > 3 ? fill(labels.namesMore, { names: first, count: rows.length - 3 }) : first);
}

/**
 * The help as sections of the list.
 * @param {{ parts: object[], page: string, text: string, size: number, labels: Record<string, string> }} help
 *   size: a part with more rows is one line on the first page. What the reader types finds its rows all the same
 */
export function helpSections({ parts, page, text, size, labels }) {
    const first = page === HELP;
    const shown = first ? parts : parts.filter((part) => part.name === page);
    return shown.map((part, index) => {
        const rows = text ? part.rows.filter((row) => stillFits(row, text)) : part.rows;
        const isFolded = first && !text && rows.length > size;
        return { key: `help/${part.name}`, heading: first && !isFolded ? part.heading : "", rows: isFolded ? [folded(part, labels)] : rows, apart: index > 0 };
    }).filter((section) => section.rows.length);
}

/** What stands over a page of the help. */
export const pageTitle = (parts, page, labels) => parts.find((part) => part.name === page)?.heading ?? labels.help;

/** The parts a reader looks for in the normal search, such as "shortcuts": an entry each, which opens that page. */
export function helpFor(text, parts, labels) {
    const typed = text.trim().toLowerCase();
    // two letters begin too many words
    if (typed.length < 3) return [];
    return [{ name: HELP, heading: labels.help }, ...parts.filter((part) => Object.hasOwn(WORDS, part.name))]
        .map(({ name, heading }) => ({ name, heading, words: [...WORDS[name], heading.toLowerCase()].filter((known) => known.startsWith(typed)) }))
        .filter(({ words }) => words.length)
        // the whole word is a hit like any other. Its beginning can be one of something else, so that gives way to a hit
        .map(({ name, heading, words }) => ({ ...pageEntry(name, heading, ""), id: `find/${name}`, step: words.includes(typed) ? "" : "page", source: HELP }));
}
