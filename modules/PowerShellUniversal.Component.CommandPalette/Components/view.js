/*
 * What the list shows, from top to bottom, as sections: { key, heading, state, total, rows }. `apart` draws a rule
 * above one,
 * `quiet` leaves out that it still searches.
 */
import { fill } from "../../../shared/js/labels.js";

const plain = (value) => String(value).toLowerCase();

/** kbar's matches with their headings as sections. Entries of a search and answers to a question come elsewhere. */
function ownSections(results) {
    const sections = [];
    let current = null;
    for (const row of results) {
        if (typeof row === "string" || !current) {
            current = { key: `own/${typeof row === "string" ? row : ""}`, heading: typeof row === "string" ? row : "", rows: [] };
            sections.push(current);
        }
        if (typeof row !== "string" && row.entry?.source === "item" && !row.entry.step) current.rows.push(row.entry);
    }
    return sections.filter((section) => section.rows.length);
}

/** An entry that is no command of the app but a step in the palette. */
export const stepEntry = (step, id, text, more = {}) => ({ id, step, text, name: text, description: "", details: [], shortcut: [], keywords: [], source: "step", parent: null, item: {}, href: "", ...more });

function sourceSection(group, entries, labels) {
    const rows = [...entries];
    if (group.state === "failed") rows.push(stepEntry("retry", `retry/${group.name}`, labels.retry, { target: group.name }));
    // nothing more to see when the hits are all there
    const more = !Number.isFinite(group.totalCount) || group.totalCount > entries.length;
    if (group.state === "done" && group.href && more) rows.push(stepEntry("all", `all/${group.name}`, Number.isFinite(group.totalCount) ? labels.allOf.replace("{count}", group.totalCount) : labels.all, { href: group.href }));
    return { key: `source/${group.name}`, heading: group.heading ?? group.name, state: group.state, failed: group.failed ?? labels.failed.replace("{source}", () => group.name), total: group.totalCount, rows };
}

/**
 * Where a source without a row stands, per state: in the bar, with its heading in the list, or nowhere. One that failed
 * always has its heading.
 * @typedef {{ searching: "Summary" | "Headings" | "Hidden", done: "Summary" | "Headings" | "Hidden" }} Places
 * @returns {Places}
 */
export const placesOf = ({ searchingSources = "Summary", emptySources = "Summary" }) => ({ searching: searchingSources, done: emptySources });

/** So many names stand in the bar; the others are a number, and all of them in its title. */
const NAMES = 5;

/**
 * What the bar below the list says about the sources without a row: which still search, and which found nothing. It stays
 * in sight while the list scrolls.
 * @param {{ name: string, state: string, heading?: string }[]} groups the sources that are asked
 * @param {object[]} sections the sections of the list
 * @param {Places} places
 * @returns {{ state: string, label: string, names: string, all: string }[]}
 */
export function barOf(groups, sections, places, labels) {
    const shown = new Set(sections.map((section) => section.key));
    const line = (state, label) => {
        if (places[state] !== "Summary") return [];
        const names = groups.filter((group) => group.state === state && !shown.has(`source/${group.name}`)).map((group) => group.heading ?? group.name);
        if (!names.length) return [];
        const first = names.slice(0, NAMES).join(", ");
        return [{ state, label, names: names.length > NAMES ? fill(labels.namesMore, { names: first, count: names.length - NAMES }) : first, all: names.join(", ") }];
    };
    return [...line("searching", labels.searchingIn), ...line("done", labels.emptyIn)];
}

/** Sections in the order the app asked for; the others keep theirs and follow. */
export function inOrder(sections, order) {
    const place = (section) => {
        const index = order.findIndex((name) => plain(name) === plain(section.heading));
        return index < 0 ? order.length : index;
    };
    return sections.map((section, index) => ({ section, index })).sort((a, b) => place(a.section) - place(b.section) || a.index - b.index).map(({ section }) => section);
}

/**
 * @param {object} view
 * @param {(string | object)[]} view.results kbar's matches with their headings
 * @param {object | null} view.inside the entry the reader opened
 * @param {{ text: string, scope: string | null }} view.query
 * @param {object[]} view.recent the entries used last
 * @param {{ name: string, state: string, heading?: string, failed?: string, href?: string, totalCount?: number }[]} view.groups the sources that are asked
 * @param {(name: string) => object[]} view.found the top entries of a source
 * @param {{ name: string, prefix?: string }[]} view.offered sources to choose
 * @param {Places} view.places
 * @param {boolean} view.short a search needs more characters, or Enter
 * @param {boolean} view.few the text has fewer characters than a search needs
 * @param {object[]} view.help parts of the help whose name the reader typed
 * @param {string[]} view.order
 * @param {Record<string, string>} view.labels
 */
export function sectionsFor({ results, inside, query, recent, groups, found, offered, help, places, short, few, order, labels }) {
    if (inside) {
        const rows = results.filter((row) => typeof row !== "string" && row.entry?.parent?.id === inside.id).map((row) => row.entry);
        return rows.length ? [{ key: "inside", heading: "", rows }] : [];
    }
    if (!query.text && !query.scope) return recent.length ? [{ key: "recent", heading: labels.recent, rows: recent }] : [];
    // a single source has no bar, so it searches at its heading
    const hasHeading = ({ state }) => places[state] === "Headings" || (state === "searching" && groups.length < 2 && places.searching !== "Hidden");
    const sources = groups.map((group) => ({ ...sourceSection(group, found(group.name), labels), quiet: places[group.state] === "Hidden" })).filter((section) => section.rows.length || hasHeading(section));
    const sections = inOrder([...(query.scope ? [] : ownSections(results)), ...sources], order);
    if (help.length) sections.push({ key: "help", heading: labels.help, rows: help });
    const choose = query.scope ? [] : offered.map((source) => stepEntry("source", `source/${source.name}`, source.name, { target: source.name, description: source.description || labels.onChoice, item: { icon: source.icon }, hint: fill(labels.searchHere, { text: query.text }) }));
    if (choose.length) sections.push({ key: "offered", heading: labels.notSearched, rows: choose, apart: true });
    if (short) sections.push({ key: "short", heading: "", rows: [stepEntry("force", "force", labels.force.replace("{text}", () => query.text), { target: query.text, few })] });
    return sections;
}

/**
 * The row Enter takes before the reader chose one: a hit, or a step of the palette once no source can bring a hit any more.
 * For very few characters, the name or a keyword of an app's entry has to begin with them: "db" is rather a search than
 * the Dashboard.
 */
export function firstRow(rows, searching) {
    // the help is read from its top
    if (rows[0]?.id.startsWith("help/")) return rows[0];
    const force = rows.find((row) => row.step === "force");
    const isMeant = (row) => !force?.few || row.source !== "item" || [row.text, ...row.keywords].some((word) => plain(word).startsWith(plain(force.target)));
    return rows.find((row) => !row.step && isMeant(row)) ?? force ?? (searching ? null : rows[0] ?? null);
}

/** What the page says to a screen reader, and shows when there is no row. */
export function messageOf(sections, { query, inside, searching, labels }) {
    if (!query.text && !inside) return "";
    const count = sections.flatMap((section) => section.rows).filter((row) => row.source !== "step").length;
    if (searching) return labels.searching;
    const failed = sections.filter((section) => section.state === "failed").map((section) => section.failed);
    if (count || failed.length) return [count ? labels.count.replace("{count}", count) : "", ...failed].filter(Boolean).join(". ");
    return sections.some((section) => section.rows.length) ? "" : labels.empty;
}
