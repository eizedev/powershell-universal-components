/*
 * Pure helpers of the pivot report component (no React, no browser APIs), so node --test covers them.
 */
import { columnsOf, originalNames } from "../../../shared/js/columns.js";

// a view or template from the server larger than this is ignored (pivotkit-core limits the view's
// content again; this only keeps a huge string from being parsed at all)
export const MAX_VIEW_LENGTH = 256 * 1024;
// rows of a clicked cell that travel to the server with -OnCellClick (the panel shows up to 1000)
export const EVENT_ROWS = 100;
// how long a template is saved or deleted on the server before the report gives up
export const ENDPOINT_TIMEOUT_MS = 30000;
// changes of the view within this time are sent to -OnViewChange once
export const VIEW_EVENT_DELAY_MS = 600;
// the height when -Height is not set: one screen. The window's height (svh: the browser's bars shown)
// minus 180 pixels for what a page shows above the report (PSU's app bar of 64 pixels, the page's
// padding, a title line), so the whole report is on screen when the page loads and the result shows
// rows enough below the toolbar, the zones and a tip. At least 600 pixels: below that pivotkit folds
// the zones into one line. The open zones take about 150 in the 2x2 grid of a wide report and about
// 390 in one column (an area narrower than 640 pixels). At most 1400 on a tall screen.
// docs/pivot/readers.md and the help of -Height name these numbers (tests/js/pivot.test.js).
export const DEFAULT_HEIGHT = "clamp(600px, calc(100svh - 180px), 1400px)";

/*
 * Rows with the column names PowerShell had: PSU camelCases the keys of the rows on their way to the
 * browser, New-UDPivotReport sends the original names along (columnNames). Values stay as they are:
 * pivotkit-core reads .NET's round-trip dates ("2026-08-16T17:31:00.0000000") as dates.
 */
export function restoreRows(rows, columnNames) {
    const list = Array.isArray(rows) ? rows.filter((r) => r && typeof r === "object" && !Array.isArray(r)) : [];
    const keys = columnsOf(list);
    const original = originalNames(keys, columnNames);
    const names = keys.map((k) => [k, original.get(k) ?? k]);
    return list.map((r) => {
        const o = {};
        for (const [k, name] of names) {
            o[name] = r[k];
        }
        return o;
    });
}

/*
 * A view from the server: an object (a hashtable in PowerShell) or a JSON string. Anything else, an
 * unparsable or an oversized string, gives undefined; pivotkit-core normalizes what is left and drops
 * what it does not know. A view is data: nothing in it runs as code.
 */
export function parseView(input) {
    if (input === null || input === undefined || input === "") {
        return undefined;
    }
    if (typeof input === "string") {
        if (input.length > MAX_VIEW_LENGTH) {
            return undefined;
        }
        try {
            return parseView(JSON.parse(input));
        } catch {
            return undefined;
        }
    }
    return typeof input === "object" && !Array.isArray(input) ? input : undefined;
}

/*
 * The reader's view in the browser tab (sessionStorage), so it survives PSU mounting the component
 * anew: PSU does that on its light/dark switch, and the component then gets the -View it was created
 * with. One entry per page path and component id, with a hash of the -View the component was mounted
 * with: a different -View from the server (a new render of the page) wins over the stored one. At most
 * VIEW_STORE_ENTRIES entries and MAX_VIEW_LENGTH characters in all, the oldest go first. Storage that
 * is blocked or full is ignored; the report then starts from -View as before.
 */
export const VIEW_STORE = "psu-pivot-views";
export const VIEW_STORE_ENTRIES = 20;

export function viewStoreKey(path, id) {
    return `${path || "/"}#${id || ""}`;
}

export function hashText(text) {
    let h = 5381;
    const s = String(text);
    for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
    return h.toString(36);
}

// the stored entries as a Map (no object keys from storage end up on a prototype)
function readStore(storage) {
    try {
        const parsed = JSON.parse(storage.getItem(VIEW_STORE) || "{}");
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return new Map();
        return new Map(Object.entries(parsed).filter(([, e]) => e && typeof e === "object" && typeof e.s === "string"));
    } catch {
        return new Map();
    }
}

// the stored view of this component, or undefined; an entry of another -View is removed
export function readStoredView(storage, key, serverKey) {
    if (!storage) return undefined;
    const entries = readStore(storage);
    const entry = entries.get(key);
    if (!entry) return undefined;
    if (entry.s !== hashText(serverKey)) {
        writeStoredView(storage, key, serverKey, undefined);
        return undefined;
    }
    return parseView(entry.v);
}

// stores the view (undefined removes it); returns false when the storage refused it
export function writeStoredView(storage, key, serverKey, view, now = Date.now()) {
    if (!storage) return false;
    try {
        const entries = readStore(storage);
        entries.delete(key);
        const list = [...entries].sort((a, b) => (b[1].t || 0) - (a[1].t || 0));
        if (view !== undefined) list.unshift([key, { s: hashText(serverKey), v: view, t: now }]);
        let kept = list.slice(0, VIEW_STORE_ENTRIES);
        let text = JSON.stringify(Object.fromEntries(kept));
        while (text.length > MAX_VIEW_LENGTH && kept.length) {
            kept = kept.slice(0, -1);
            text = JSON.stringify(Object.fromEntries(kept));
        }
        storage.setItem(VIEW_STORE, text);
        return kept.some(([k]) => k === key) || view === undefined;
    } catch {
        return false;
    }
}

/*
 * The reader's view in the address bar: one entry per report in the URL fragment,
 * #pivot-<storageKey>=<view>, several joined with "&"; other parts of the fragment stay as they are.
 * The fragment belongs to the tab (a reload and PSU's light/dark switch keep it, measured on PSU
 * 2026.3.4) and travels with a copied link, so the address bar shares the report. The view is compact
 * JSON as base64url (UTF-8); a view longer than MAX_LINK_VIEW_LENGTH stays out of the address bar
 * (the tab's sessionStorage still keeps it). What comes from a link is untrusted: it goes through
 * parseView like every view, and the report checks it against the data.
 */
export const LINK_PREFIX = "pivot-";
export const MAX_LINK_VIEW_LENGTH = 8000;

function toBase64Url(text) {
    const bytes = new TextEncoder().encode(text);
    let binary = "";
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text) {
    if (!/^[A-Za-z0-9_-]*$/.test(text)) return undefined;
    try {
        const binary = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
        return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
    } catch {
        return undefined;
    }
}

// the view as it goes into the fragment, or undefined when it is too long for an address bar
export function encodeLinkView(view) {
    const text = toBase64Url(JSON.stringify(view));
    return text.length <= MAX_LINK_VIEW_LENGTH ? text : undefined;
}

export function decodeLinkView(text) {
    if (typeof text !== "string" || !text || text.length > MAX_LINK_VIEW_LENGTH) return undefined;
    const json = fromBase64Url(text);
    return json === undefined ? undefined : parseView(json);
}

function linkName(key) {
    return LINK_PREFIX + encodeURIComponent(key || "");
}

// the view of report `key` in a fragment ("#a&pivot-x=..."), or undefined
export function readLinkView(hash, key) {
    const name = linkName(key) + "=";
    const part = String(hash || "").replace(/^#/, "").split("&").find((p) => p.startsWith(name));
    return part === undefined ? undefined : decodeLinkView(part.slice(name.length));
}

// the fragment with the view of report `key` set (undefined removes it), other parts kept in place
export function writeLinkView(hash, key, view) {
    const name = linkName(key) + "=";
    const parts = String(hash || "").replace(/^#/, "").split("&").filter((p) => p !== "");
    const text = view === undefined ? undefined : encodeLinkView(view);
    const at = parts.findIndex((p) => p.startsWith(name));
    if (text === undefined) {
        if (at >= 0) parts.splice(at, 1);
    } else if (at >= 0) {
        parts[at] = name + text;
    } else {
        parts.push(name + text);
    }
    return parts.length ? "#" + parts.join("&") : "";
}

/*
 * A view from outside the app - the address bar (a link someone shared), the tab's sessionStorage -
 * kept to pivotkit's limits for views from outside (pivotkit-core's OUTSIDE_LIMITS, passed in by the
 * caller, so this file needs no pivotkit): the first `filters` filters, the rest left out as
 * pivotkit's normalize() leaves them out, and no view at all above `json` characters. pivotkit then
 * checks what is left against the data like every view. Without this the report would read such a
 * view with the host's limits (128 filters), since it reaches pivotkit as the host's view prop.
 */
export function outsideView(view, limits) {
    if (!view || typeof view !== "object" || Array.isArray(view)) return undefined;
    if (JSON.stringify(view).length > limits.json) return undefined;
    if (Array.isArray(view.filters) && view.filters.length > limits.filters) return { ...view, filters: view.filters.slice(0, limits.filters) };
    return view;
}

// the fragment without pivotkit's entry for a report without a key ("#pivot=..."), other parts kept
export function withoutBareLink(hash) {
    const parts = String(hash || "").replace(/^#/, "").split("&").filter((p) => p !== "" && !p.startsWith("pivot="));
    return parts.length ? "#" + parts.join("&") : "";
}

/*
 * The view a report starts with in this tab, or undefined for -View, in this order: the view in the
 * address bar (from: "link" - this tab's own, or a link someone shared), the tab's sessionStorage
 * (kept under the -View it was mounted with, from: "tab"), the reader's view the server sent as
 * -SavedView (from: "saved"). A -SavedView is only a starting point for a tab without a view of its
 * own: PSU's $Session belongs to the browser, not the tab, so a view stored there may come from
 * another tab and must never replace the view this tab shows. An empty view counts as none.
 */
export function startViewOf(storage, key, serverKey, savedView, linkView) {
    const usable = (v) => Boolean(v && typeof v === "object" && Object.keys(v).length > 0);
    const stored = readStoredView(storage, key, serverKey);
    // inStorage: sessionStorage holds this view already (nothing to write)
    if (usable(linkView)) return { view: linkView, from: "link", inStorage: usable(stored) && JSON.stringify(stored) === JSON.stringify(linkView) };
    if (usable(stored)) return { view: stored, from: "tab", inStorage: true };
    const saved = parseView(savedView);
    return usable(saved) ? { view: saved, from: "saved", inStorage: false } : undefined;
}

/*
 * The templates the server sends: { name, view, scope, deletable }, keys in any case (PSU camelCases
 * them), the view an object or JSON. scope is "shared" or "user"; without it a deletable entry is the
 * reader's own (pivotkit's rule). Entries without a name or a usable view are left out; the first of two
 * entries with the same name in the same scope wins.
 */
export function readTemplates(list) {
    const out = [];
    const seen = new Set();
    for (const entry of Array.isArray(list) ? list : list ? [list] : []) {
        if (!entry || typeof entry !== "object") {
            continue;
        }
        const get = (key) => entry[Object.keys(entry).find((k) => k.toLowerCase() === key)];
        const name = get("name");
        const view = parseView(get("view"));
        const deletable = get("deletable") === true;
        const given = String(get("scope") ?? "").toLowerCase();
        const scope = given === "shared" || given === "user" ? given : deletable ? "user" : "shared";
        if (typeof name !== "string" || !name.trim() || !view || seen.has(templateKey(scope, name))) {
            continue;
        }
        seen.add(templateKey(scope, name));
        out.push({ name, view, scope, deletable });
    }
    return out;
}

// one template per scope and name
export function templateKey(scope, name) {
    return `${scope === "shared" ? "shared" : "user"}\u0000${name}`;
}

/*
 * The templates the report shows: the server's, then the ones saved or published since the page
 * loaded (until the server sends them itself), without the deleted ones (by scope and name). A saved
 * view replaces a deletable one of the same name and scope, never a read-only one; a published view
 * (scope shared, from an admin) replaces the shared view of its name. Also puts the views of a template
 * store over the shipped ones, by the same rule.
 */
export function mergeTemplates(server, saved, deleted) {
    const out = server.filter((t) => !deleted.has(templateKey(t.scope, t.name)));
    for (const t of saved) {
        if (deleted.has(templateKey(t.scope, t.name))) {
            continue;
        }
        const i = out.findIndex((o) => o.name === t.name && o.scope === t.scope);
        if (i < 0) {
            out.push(t);
        } else if (out[i].deletable || t.scope === "shared") {
            out[i] = t;
        }
    }
    return out;
}

/*
 * The source the report shows (-SourceId, -SourceName): { id, name } with plain text of at most 256
 * characters, or undefined without an id.
 */
export function sourceOf(source) {
    if (!source || typeof source !== "object") return undefined;
    const text = (v) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 256) : undefined);
    const id = text(source.id);
    if (!id) return undefined;
    const name = text(source.name);
    return name ? { id, name } : { id };
}

/*
 * -SchemaUrl: undefined (pivotkit's default), null for '' (no $schema), else the address. A path on the
 * instance (/assets/pivot/schema/view-file-2.json) gets the page's origin, so a downloaded view names
 * the address the reader used. The server checks the value with the same rule ($Script:SchemaUrlPattern,
 * Get-UDPivotSchemaUrl). What it would refuse falls back to pivotkit's default: another scheme,
 * "//host", "/\host", or a path on a page without a usable origin.
 */
export function schemaUrlOf(value, origin = globalThis.location?.origin) {
    if (value === undefined || value === null) return undefined;
    const text = String(value).trim();
    if (!text) return null;
    if (/^https:\/\/[^\s/?#@\\]+([/?#]\S*)?$/i.test(text)) return text;
    if (!/^\/(?![/\\])\S*$/.test(text) || typeof origin !== "string" || !/^https?:\/\/[^\s/?#@\\]+$/.test(origin)) return undefined;
    const address = new URL(text, origin);
    // the same text the server writes (Resolve-UDPivotSchemaUrl): the origin, then the path as given
    return address.origin === origin ? origin + text : undefined;
}

/*
 * The limits of -ImportLimit pivotkit-core's LIMITS knows for a loaded file (the module's
 * $Script:ImportLimitKeys keeps the same list); pivotkit refuses an unknown limit with an error.
 */
export const IMPORT_LIMIT_KEYS = Object.freeze(["fileBytes", "rows", "columns", "importCells", "textLength", "repeatedText", "archiveEntries", "unpackedBytes"]);

/*
 * -ImportLimit as pivotkit-react's importLimits (merged over its limits for a loaded file only): the known keys (PSU's serializer camelCases them already) with
 * whole numbers from 1 to Number.MAX_SAFE_INTEGER, or undefined when none is left. Anything else is
 * left out, so a wrong value never stops the report (pivotkit throws INVALID_OPTION on it).
 */
export function importLimitsOf(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
    const out = {};
    for (const key of IMPORT_LIMIT_KEYS) {
        const v = Object.hasOwn(value, key) ? value[key] : undefined;
        if (Number.isSafeInteger(v) && v >= 1) out[key] = v;
    }
    return Object.keys(out).length ? out : undefined;
}

/*
 * -ExportData as pivotkit-react's exportData: true, { columns } (the names the server checked against
 * the data), or false. Keys in any case (PSU camelCases them). A columns entry that is no list of names
 * becomes an empty list, which pivotkit reads as "nothing": a mistake hands out no column, never all.
 */
export function exportDataOf(value) {
    if (value === true) return true;
    if (!value || typeof value !== "object" || Array.isArray(value)) return false;
    const key = Object.keys(value).find((k) => k.toLowerCase() === "columns");
    if (key === undefined) return true;
    const list = typeof value[key] === "string" ? [value[key]] : value[key];
    return { columns: Array.isArray(list) ? list.filter((c) => typeof c === "string" && c !== "") : [] };
}

/*
 * pivotkit's explanation of Export, Source data says "with every field". With -ExportDataColumn the
 * file holds only those columns: the explanation names them instead (English or German, as the report's
 * labels), unless the app gives its own text in -Labels (settingInfo.exportDataCsv).
 */
const SOURCE_DATA_INFO = {
    en: "All the original rows behind the report, before grouping, filters and totals, with these columns only: {columns}. For your own analysis. A text that Excel, LibreOffice or Google Sheets could run as a formula gets a ' in front: @anna becomes '@anna. Numbers keep all their digits. An Excel in the report's language opens it with a double click.",
    de: "Alle urspr\u00fcnglichen Zeilen hinter dem Bericht, vor Gruppierung, Filtern und Summen, nur mit diesen Spalten: {columns}. F\u00fcr eigene Auswertungen. Ein Text, den Excel, LibreOffice oder Google Sheets als Formel ausf\u00fchren k\u00f6nnte, bekommt ein ' davor: Aus @anna wird '@anna. Zahlen behalten alle Stellen. Ein Excel in der Sprache des Berichts \u00f6ffnet die Datei per Doppelklick."
};
const MAX_INFO_COLUMNS = 12;

export function exportDataLabels(labels, exportData, locale) {
    const base = labels && typeof labels === "object" && !Array.isArray(labels) ? labels : undefined;
    const columns = exportData && typeof exportData === "object" && Array.isArray(exportData.columns) ? exportData.columns : undefined;
    if (!columns || columns.length === 0) return base;
    const own = base && base.settingInfo && typeof base.settingInfo === "object" ? base.settingInfo : undefined;
    if (own && Object.hasOwn(own, "exportDataCsv")) return base;
    const shown = columns.slice(0, MAX_INFO_COLUMNS).join(", ") + (columns.length > MAX_INFO_COLUMNS ? ", \u2026" : "");
    const text = (/^de(-|$)/i.test(String(locale || "")) ? SOURCE_DATA_INFO.de : SOURCE_DATA_INFO.en).replace("{columns}", () => shown);
    return { ...(base || {}), settingInfo: { ...(own || {}), exportDataCsv: text } };
}

/* "open" or "collapsed" for -FieldList, else undefined. */
export function fieldListOf(value) {
    const v = String(value ?? "").toLowerCase();
    return v === "open" || v === "collapsed" ? v : undefined;
}

/* "open" or "folded" for -Zones, else undefined (pivotkit decides by the report's height). */
export function zonesOf(value) {
    const v = String(value ?? "").toLowerCase();
    return v === "open" || v === "folded" ? v : undefined;
}

/*
 * The admin panel's table of the columns: name, type, distinct values and blanks, from pivotkit-core's
 * encoded data (encode()).
 */
export function columnSummary(encoded) {
    const columns = encoded && Array.isArray(encoded.columns) ? encoded.columns : [];
    return columns
        .filter((c) => !c.derived)
        .map((c) => {
            let blanks = 0;
            if (c.codes) for (let i = 0; i < c.codes.length; i++) if (c.codes[i] < 0) blanks++;
            return { name: c.name, type: c.type, distinct: Array.isArray(c.dict) ? c.dict.length : 0, blanks };
        });
}

// the browser's own timings of the report (pivotkit measures them into the performance timeline)
export const TIMING_NAMES = ["encode", "computePivot", "toGrid"];

export function lastTimings(entriesByName) {
    const out = {};
    for (const name of TIMING_NAMES) {
        const list = entriesByName(`pivotkit:${name}`) || [];
        const last = list[list.length - 1];
        if (last && Number.isFinite(last.duration)) out[name] = Math.round(last.duration * 10) / 10;
    }
    return out;
}

/*
 * What -OnCellClick sends to the server as $EventData: the key paths of the cell with the fields they
 * belong to (filter: one { field, value } per level, rows first), the value as computed and as shown,
 * the number of source rows and the first EVENT_ROWS of them.
 */
export function cellEvent(cell, view, limit = EVENT_ROWS) {
    const rowFields = view && Array.isArray(view.rows) ? view.rows : [];
    const colFields = view && Array.isArray(view.cols) ? view.cols : [];
    const row = Array.isArray(cell.row) ? cell.row : [];
    const col = Array.isArray(cell.col) ? cell.col : [];
    const filter = [...row.map((value, i) => ({ field: rowFields[i] ?? null, value })), ...col.map((value, i) => ({ field: colFields[i] ?? null, value }))];
    const valueSpec = view && Array.isArray(view.values) && cell.valueIndex !== undefined ? view.values[cell.valueIndex] : undefined;
    return {
        row,
        col,
        rowFields: rowFields.slice(0, row.length),
        colFields: colFields.slice(0, col.length),
        filter,
        valueField: valueSpec ? (valueSpec.label ?? valueSpec.field ?? null) : null,
        value: cell.value === undefined ? null : cell.value,
        text: cell.text ?? null,
        count: cell.count ?? 0,
        rows: Array.isArray(cell.rows) ? cell.rows.slice(0, limit) : []
    };
}

// -OnDataLoad: at most this many columns are named in $EventData, each name at most this long
export const EVENT_COLUMNS = 200;
export const EVENT_TEXT_LENGTH = 256;

// control characters (C0, C1) and the characters that turn text around (U+202A-202E, U+2066-2069):
// a file name with a line break must not forge a line in the server's log
// eslint-disable-next-line no-control-regex -- matches control characters on purpose, to remove them
const UNSAFE_TEXT = /[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g;

function eventText(value) {
    return typeof value === "string" ? value.replace(UNSAFE_TEXT, " ").slice(0, EVENT_TEXT_LENGTH) : null;
}

/*
 * What -OnDataLoad sends to the server as $EventData when the data shown changed (pivotkit's
 * onDataLoad): why (cause), which data (source, the file's name, size and type, whether it was
 * pasted, the sheet), how much (rows, columnCount, the first EVENT_COLUMNS columns with their types)
 * and the codes of the readers' notes. Never a value of the file: names come from the file, so they
 * are cut and sent as text. Names and messages are the reader's; the server shows them as text.
 */
export function dataLoadEvent(detail) {
    const d = detail && typeof detail === "object" ? detail : {};
    const columns = Array.isArray(d.columns) ? d.columns : [];
    const file = d.file && typeof d.file === "object" ? d.file : null;
    const source = d.source && typeof d.source === "object" ? d.source : null;
    return {
        cause: ["load", "original", "undo", "redo", "restore"].includes(d.cause) ? d.cause : null,
        source: source ? { id: eventText(source.id), name: eventText(source.name) } : null,
        file: file ? { name: eventText(file.name), size: Number.isFinite(file.size) ? file.size : null, type: eventText(file.type) } : null,
        // pivotkit names pasted data like a file, in the reader's language, and marks it file.pasted
        pasted: file?.pasted === true,
        sheet: eventText(d.sheet),
        rows: Number.isFinite(d.rows) ? d.rows : 0,
        columnCount: columns.length,
        columns: columns.slice(0, EVENT_COLUMNS).map((c) => ({ name: eventText(c && c.name), type: eventText(c && c.type) })),
        notes: (Array.isArray(d.notes) ? d.notes : []).map((n) => eventText(n && n.code)).filter(Boolean)
    };
}

// what the reader sees when the server failed without saying why
export const SERVER_ERROR = "the server reported an error";

// what the reader sees when PSU no longer knows this page: a session keeps the 5 page loads used last
// (PSU_APP_PAGE_MAX) and drops the handlers of the others, also of a tab that is still open
export const PAGE_GONE = "the server no longer knows this page. Reload it, then try again";

/* PSU found no handler, ran nothing and still answers 200, with {} (measured on PSU 2026.2.5 and 2026.3.5).
 * A script block's output is always inside an array: [] without output, [{}] for an empty hashtable. */
const isPageGone = (response) => JSON.stringify(response) === "{}" || String(response).trim() === "{}";

/* The one object a script block returned, as a reader of its keys in any case; null for anything else. */
function answerOf(response) {
    let value = response;
    if (typeof value === "string") {
        try {
            value = JSON.parse(value);
        } catch {
            return null;
        }
    }
    if (Array.isArray(value)) {
        value = value.length === 1 ? value[0] : null;
    }
    return value && typeof value === "object" ? (key) => value[Object.keys(value).find((k) => k.toLowerCase() === key)] : null;
}

/*
 * The answer of a PSU endpoint (-OnSaveTemplate, -OnDeleteTemplate) as an error message, or null when
 * it succeeded. PSU answers with the script block's output as JSON text; a script block that throws
 * answers with an error object, and one that returns @{ error = '...' } (or a hashtable with
 * success = $false and a message) refuses on purpose with that message.
 */
export function endpointError(response) {
    if (isPageGone(response)) {
        return PAGE_GONE;
    }
    const get = answerOf(response);
    if (!get) {
        return null;
    }
    // a script block that threw: PSU answers [{ "type": "error", "errorRecords": [{ "location": "" }] }]
    // without the message (measured on PSU 2026.3.4); the message is in the PSU log
    if (get("type") === "error" || Array.isArray(get("errorrecords"))) {
        const record = Array.isArray(get("errorrecords")) ? get("errorrecords")[0] : null;
        const message = record && typeof record === "object" ? record.message ?? record.Message : null;
        return typeof message === "string" && message ? message : SERVER_ERROR;
    }
    const error = get("error");
    if (error) {
        if (typeof error === "string") {
            return error;
        }
        const message = typeof error === "object" ? error.message ?? error.Message : null;
        return typeof message === "string" && message ? message : "the server refused";
    }
    if (get("success") === false) {
        const message = get("message");
        return typeof message === "string" && message ? message : "the server refused";
    }
    return null;
}

const NO_ANSWER = "no answer from the server";

/*
 * Calls a PSU endpoint and resolves when the server answered: rejects with the server's message when
 * endpointError finds one, or when no answer came within the timeout (PSU's promise resolves only on
 * an answer).
 */
export function callEndpoint(endpoint, payload, timeoutMs = ENDPOINT_TIMEOUT_MS) {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(NO_ANSWER)), timeoutMs);
        Promise.resolve()
            .then(() => endpoint(payload))
            .then(
                (response) => {
                    clearTimeout(timer);
                    const error = endpointError(response);
                    if (error) {
                        reject(new Error(error));
                    } else {
                        resolve(response);
                    }
                },
                (e) => {
                    clearTimeout(timer);
                    reject(e instanceof Error ? e : new Error(String(e)));
                }
            );
    });
}

// what the server answers when it no longer knows the report's store (Invoke-UDPivotTemplateRequest)
const STORE_GONE = "This page is out of date (the app was restarted); reload it.";
// the pauses between two questions for the views of a store that is busy: the first
// one and the longest; each varies a little
const STORE_FIRST_PAUSE_MS = 400;
const STORE_LONGEST_PAUSE_MS = 2500;

// one question for the store's views; PAGE_GONE as an answer, any other failure rejects
function ask(endpoint, timeoutMs) {
    return callEndpoint(endpoint, {}, timeoutMs).catch((e) => {
        if (e.message === PAGE_GONE) return PAGE_GONE;
        throw e;
    });
}

/*
 * The views of the report's template store (-TemplateStore): { templates, failed }, failed when some or
 * all could not be read, and reload when the page has to be loaded anew. Asks again while the store is
 * busy, and while the server does not know the page: PSU 2026.3 answers so for a moment after
 * Sync-UDElement, until the region's new content is there. After timeoutSec (-LoadTimeoutSec of
 * the store) it stops and tells the server, for a warning in the app's log. endpoint: gives
 * the current handler; stopped: whether the answer is still wanted. Never rejects.
 */
export async function listStoreViews(endpoint, stopped, timeoutSec) {
    const end = Date.now() + timeoutSec * 1000;
    let reload = false;
    let late = false;
    try {
        for (let pause = STORE_FIRST_PAUSE_MS; !stopped(); pause = Math.min(pause * 1.5, STORE_LONGEST_PAUSE_MS)) {
            const response = await ask(endpoint(), end - Date.now());
            reload = response === PAGE_GONE;
            const get = reload ? null : answerOf(response);
            if (get && get("busy") !== true) {
                return { templates: readTemplates(JSON.parse(get("templates"))), failed: get("failed") === true };
            }
            if (!get && !reload) break;
            const left = end - Date.now();
            if (left < STORE_FIRST_PAUSE_MS) {
                late = !reload;
                break;
            }
            // the last pauses get shorter, so that it asks until the time is over
            await new Promise((resolve) => setTimeout(resolve, Math.min(pause * (0.5 + Math.random()), left / 2)));
        }
    } catch (e) {
        // no answer in the time that was left: a page that was gone before still is
        reload = e.message === STORE_GONE || (reload && e.message === NO_ANSWER);
        late = !reload && e.message === NO_ANSWER;
    }
    if (late && !stopped()) callEndpoint(endpoint(), { late }).catch(() => {});
    return { templates: [], failed: true, reload };
}

// on a phone the zones stack above the table: the report takes almost the whole window there (the
// page scrolls to it, the table scrolls inside it), as pivotkit-react's README advises
export const NARROW_HEIGHT = "calc(100svh - 24px)";
export const NARROW_QUERY = "(max-width: 639px)";

/* The report's height: -Height as given (a number is pixels), or the default for the window's width. */
export function heightOf(height, narrow = false) {
    if (typeof height === "number" && Number.isFinite(height) && height > 0) {
        return height;
    }
    if (typeof height === "string" && height.trim()) {
        return height.trim();
    }
    return narrow ? NARROW_HEIGHT : DEFAULT_HEIGHT;
}

/* "auto", "light" or "dark" (PSU sends the parameter as given). */
export function themeOf(theme) {
    const t = String(theme ?? "auto").toLowerCase();
    return t === "light" || t === "dark" ? t : "auto";
}

/*
 * Props New-UDPivotReport sends as JSON text: -FieldDefaults (with -FieldDescriptions), -Schema and
 * -ChartOptions. PSU camelCases the keys of objects in props on their way to the browser, which would
 * turn the field names in them ("LeadHours") and a schema's names ("Release") into other names; it
 * leaves strings alone. The server has checked them; this only refuses what is not a JSON object or
 * longer than `max` characters.
 */
export const MAX_SCHEMA_LENGTH = 1024 * 1024;
export const MAX_OPTIONS_LENGTH = 64 * 1024;

export function parseJsonObject(text, max) {
    if (typeof text !== "string" || !text || text.length > max) {
        return undefined;
    }
    try {
        const value = JSON.parse(text);
        return value && typeof value === "object" && !Array.isArray(value) ? value : undefined;
    } catch {
        return undefined;
    }
}

/*
 * -ColorMap as pivotkit takes it, { name: [light, dark] }, from the list PowerShell sends
 * (ConvertTo-PSUComponentColorMap), or undefined without one. pivotkit matches the names without
 * regard to case and leaves out what is no colour.
 */
export function colorsByName(list) {
    const entries = (Array.isArray(list) ? list : []).filter((entry) => entry && entry.name !== undefined && entry.name !== null);
    return entries.length ? Object.fromEntries(entries.map(({ name, light, dark }) => [String(name), [light, dark]])) : undefined;
}

/*
 * The fieldDefaults the report gets: what the schema says about each field (pivotkit-core's
 * fieldDefaultsFromSchema), with the server's -FieldDefaults and -FieldDescriptions over it, key by key.
 * Field names match without regard to case; an entry takes the spelling of the data's column when there
 * is one (columnNames), else the server's, else the schema's. Undefined when there is nothing.
 */
export function mergeFieldDefaults(schemaDefaults, serverDefaults, columnNames) {
    const isEntry = (e) => e && typeof e === "object" && !Array.isArray(e);
    const spelling = new Map((Array.isArray(columnNames) ? columnNames : []).map((n) => [String(n).toLowerCase(), String(n)]));
    const out = new Map();
    for (const source of [schemaDefaults, serverDefaults]) {
        if (!isEntry(source)) continue;
        for (const [name, entry] of Object.entries(source)) {
            if (!isEntry(entry)) continue;
            const key = name.toLowerCase();
            const before = out.get(key);
            // the server's entry comes second: its spelling wins over the schema's
            out.set(key, { name: spelling.get(key) ?? name, entry: { ...(before?.entry ?? {}), ...entry } });
        }
    }
    if (!out.size) return undefined;
    const result = {};
    // defineProperty: a field named "__proto__" stays a field
    for (const { name, entry } of out.values()) Object.defineProperty(result, name, { value: entry, enumerable: true });
    return result;
}

/* -Tips as pivotkit takes it: "on", "off", or the tip ids allowed. Anything else is "on". */
export function tipsOf(tips) {
    const list = (Array.isArray(tips) ? tips : typeof tips === "string" ? tips.split(",") : []).map((t) => String(t).trim()).filter(Boolean);
    if (!list.length) return "on";
    if (list.length === 1 && /^(on|off)$/i.test(list[0])) return list[0].toLowerCase();
    return list;
}

// a PSU component as New-UD* commands return it: an object with its type
const isComponent = (item) => item !== null && typeof item === "object" && typeof item.type === "string";

/*
 * -LoadingIndicator: the PSU components its script block returned, for PSU to render in the
 * skeleton's place; [] (an empty block) shows nothing there; undefined (not set) keeps the skeleton.
 */
export function loadingIndicatorOf(value) {
    if (value === undefined || value === null) return undefined;
    return (Array.isArray(value) ? value : [value]).filter(isComponent);
}

/* "on" or "off" for -FieldInfo, -ZoneInfo, -SettingInfo and -Grow, else undefined (the reader or pivotkit decides). */
export function switchOf(value) {
    const v = String(value ?? "").toLowerCase();
    return v === "on" || v === "off" ? v : undefined;
}

/* -Help as pivotkit's help: false (Off), "more" (More only), else undefined (pivotkit's default, on). */
export function helpOf(value) {
    const v = String(value ?? "").toLowerCase();
    return v === "off" ? false : v === "more" ? "more" : undefined;
}

/* -HelpTopics and -HelpQuestions: the JSON text of pivotkit's helpTopics ({ builtIn, own }), or undefined. */
export const MAX_HELP_LENGTH = 256 * 1024;
export function helpTopicsOf(text) {
    return parseJsonObject(text, MAX_HELP_LENGTH);
}

/*
 * -HelpDocs as pivotkit's docsUrl: false, an address (`url`), or, from the JSON text of question id ->
 * address (`mapText`), a function of the question's id that returns its address or null (no link).
 * Undefined without either: pivotkit's own docs. pivotkit makes a link only of an http(s) or relative
 * address.
 */
export function docsUrlOf(url, mapText) {
    if (url === false || url === "false") return false;
    if (typeof url === "string" && url.trim()) return url.trim();
    const map = parseJsonObject(mapText, MAX_HELP_LENGTH);
    if (!map) return undefined;
    return (id) => (Object.hasOwn(map, id) && typeof map[id] === "string" ? map[id] : null);
}

/*
 * -HelpLink, or a -HelpDocs hashtable without it, as pivotkit's helpLink: false, or { url, text } from
 * JSON text (text a string or { en, de }). Undefined without it: the link follows docsUrl. pivotkit
 * checks the address and the text again and leaves out a link it cannot take.
 */
export function helpLinkOf(value) {
    if (value === false || value === "false") return false;
    const link = parseJsonObject(value, MAX_HELP_LENGTH);
    if (!link || typeof link.url !== "string") return undefined;
    return link.text === undefined ? { url: link.url } : { url: link.url, text: link.text };
}

/*
 * New-UDPivotReport -Uri -Source: pivotkit-server's rows route answer, as the JSON text PowerShell
 * passed on (records). Its columns, types and data are the columnar data pivotkit-core's encode takes
 * as it is (one array per column); { table, withheld, rowCount }, or undefined for anything else: text
 * that does not parse, columns that are not names, a column without its array. pivotkit checks the
 * values themselves.
 */
export function recordsOf(text) {
    if (typeof text !== "string" || text === "") return undefined;
    let answer;
    try {
        answer = JSON.parse(text);
    } catch {
        return undefined;
    }
    if (!answer || typeof answer !== "object" || Array.isArray(answer)) return undefined;
    const { columns, types, data } = answer;
    if (!Array.isArray(columns) || !columns.every((c) => typeof c === "string")) return undefined;
    if (!Array.isArray(data) || data.length !== columns.length || !data.every(Array.isArray)) return undefined;
    if (types !== undefined && (!Array.isArray(types) || types.length !== columns.length)) return undefined;
    const table = types === undefined ? { columns, data } : { columns, types, data };
    const withheld = Array.isArray(answer.withheld) ? answer.withheld.filter((w) => typeof w === "string") : [];
    return { table, withheld, rowCount: Number.isFinite(answer.rowCount) ? answer.rowCount : undefined };
}

/*
 * The data's fields a view uses: rows, columns, values, filters, sort and the fields derived fields
 * are made from, each once (without case, the first spelling kept). A derived field's own name is no
 * field of the data and stays out.
 */
export function viewFieldsOf(view) {
    if (!view || typeof view !== "object") return [];
    const derived = new Set((Array.isArray(view.derived) ? view.derived : []).map((d) => String(d?.name ?? "").toLowerCase()));
    const names = [];
    const seen = new Set();
    const add = (name) => {
        if (typeof name !== "string" || name === "") return;
        const key = name.toLowerCase();
        if (seen.has(key) || derived.has(key)) return;
        seen.add(key);
        names.push(name);
    };
    const list = (value) => (Array.isArray(value) ? value : []);
    list(view.rows).forEach(add);
    list(view.cols).forEach(add);
    for (const key of ["values", "filters", "sort"]) list(view[key]).forEach((item) => add(item?.field));
    list(view.derived).forEach((d) => add(d?.field));
    return names;
}

// the fields of `view` the server held back from this person (its answer's withheld), as the view names them
export function withheldFieldsOf(view, withheld) {
    const held = new Set((Array.isArray(withheld) ? withheld : []).map((w) => String(w).toLowerCase()));
    return held.size ? viewFieldsOf(view).filter((f) => held.has(f.toLowerCase())) : [];
}

const PROBLEM_KINDS = ["signIn", "notAllowed", "notSetUp", "badLink", "noData", "tooLarge", "busy", "unreachable", "serverError"];
const MAX_PROBLEM_FIELDS = 64;
const MAX_PROBLEM_TEXT = 1000;

/* What New-UDPivotReport says went wrong (its problem prop), kept to its known kinds and sizes. */
export function problemOf(problem) {
    if (!problem || typeof problem !== "object" || Array.isArray(problem)) return undefined;
    const kind = PROBLEM_KINDS.includes(problem.kind) ? problem.kind : "serverError";
    const text = (v) => (typeof v === "string" && v !== "" ? v.slice(0, MAX_PROBLEM_TEXT) : undefined);
    const fields = Array.isArray(problem.fields) ? problem.fields.filter((f) => typeof f === "string").slice(0, MAX_PROBLEM_FIELDS) : [];
    const retryAfter = Number.isInteger(problem.retryAfter) && problem.retryAfter >= 0 ? problem.retryAfter : undefined;
    return { kind, fields, retryAfter, detail: text(problem.detail), requestId: text(problem.requestId) };
}

const PROBLEM_TEXTS = {
    en: {
        signIn: ["Sign in again", "Your sign-in has expired or was not accepted by the report service. Sign in again, then open this page once more."],
        notAllowed: ["Not available for you", "You may not see the rows of this report{fields}. The operator of the report service decides what you may see."],
        notSetUp: ["Not set up for your sign-in", "The report service is not set up for your sign-in yet. Tell the operator of the report service."],
        badLink: ["This link does not fit", "A value of the link or the name of its view does not fit this report. Ask for a new link."],
        noData: ["No data", "The data of this report is not available at the moment."],
        tooLarge: ["Too much data", "This report has too many rows to open here. Choose fewer rows, for example with a parameter of the link."],
        busy: ["The report service is busy", "The report service is busy. Try again {when}."],
        unreachable: ["The report service does not answer", "The report service could not be reached. Try again later."],
        serverError: ["The report could not be loaded", "The report service could not hand out the rows. Try again later."],
        fields: ": {list}",
        seconds: "in {n} seconds",
        moment: "in a moment",
        reference: "For the operator: request {id}"
    },
    de: {
        signIn: ["Bitte erneut anmelden", "Ihre Anmeldung ist abgelaufen oder wurde vom Berichtsdienst nicht angenommen. Melden Sie sich erneut an und öffnen Sie die Seite noch einmal."],
        notAllowed: ["Für Sie nicht verfügbar", "Sie dürfen die Zeilen dieses Berichts nicht sehen{fields}. Was Sie sehen dürfen, entscheidet der Betreiber des Berichtsdienstes."],
        notSetUp: ["Für Ihre Anmeldung nicht eingerichtet", "Der Berichtsdienst ist für Ihre Anmeldung noch nicht eingerichtet. Wenden Sie sich an den Betreiber des Berichtsdienstes."],
        badLink: ["Dieser Link passt nicht", "Ein Wert des Links oder der Name seiner Ansicht passt nicht zu diesem Bericht. Bitten Sie um einen neuen Link."],
        noData: ["Keine Daten", "Die Daten dieses Berichts sind gerade nicht verfügbar."],
        tooLarge: ["Zu viele Daten", "Dieser Bericht hat zu viele Zeilen, um ihn hier zu öffnen. Wählen Sie weniger Zeilen, zum Beispiel mit einem Parameter des Links."],
        busy: ["Der Berichtsdienst ist ausgelastet", "Der Berichtsdienst ist ausgelastet. Versuchen Sie es {when} erneut."],
        unreachable: ["Der Berichtsdienst antwortet nicht", "Der Berichtsdienst war nicht erreichbar. Versuchen Sie es später erneut."],
        serverError: ["Der Bericht ließ sich nicht laden", "Der Berichtsdienst konnte die Zeilen nicht liefern. Versuchen Sie es später erneut."],
        fields: ": {list}",
        seconds: "in {n} Sekunden",
        moment: "gleich",
        reference: "Für den Betreiber: Anfrage {id}"
    }
};

const languageOf = (locale) => (/^de(-|$)/i.test(String(locale || "")) ? "de" : "en");

/*
 * { title, text, reference } for a problem of problemOf, in German for a de-* locale, else English.
 * A too large answer shows the server's own message where it sent one: it names the limit.
 */
export function problemText(problem, locale) {
    const words = PROBLEM_TEXTS[languageOf(locale)];
    const p = problem || { kind: "serverError", fields: [] };
    const [title, template] = words[p.kind] || words.serverError;
    let text = template
        .replace("{fields}", () => (p.fields && p.fields.length ? words.fields.replace("{list}", () => p.fields.join(", ")) : ""))
        .replace("{when}", () => (p.retryAfter !== undefined ? words.seconds.replace("{n}", String(p.retryAfter)) : words.moment));
    if (p.kind === "tooLarge" && p.detail) text = p.detail;
    return { title, text, reference: p.requestId ? words.reference.replace("{id}", () => p.requestId) : undefined };
}

const WITHHELD_TEXTS = {
    en: "This view needs {list}, which the report service does not hand out to you. The report leaves {it} out. The operator of the report service decides which fields you may see.",
    de: "Diese Ansicht braucht {list}, {rel} der Berichtsdienst Ihnen nicht herausgibt. Der Bericht lässt {it} weg. Welche Felder Sie sehen dürfen, entscheidet der Betreiber des Berichtsdienstes."
};

const STORE_TEXTS = {
    en: {
        loading: "Loading saved views…",
        missing: "Saved views could not be loaded.",
        goOn: "You can keep working with the report.",
        reload: "Reload the page to see them.",
        again: "Try again",
        close: "Close",
        shared: "Shared views"
    },
    de: {
        loading: "Gespeicherte Ansichten werden geladen…",
        missing: "Gespeicherte Ansichten konnten nicht geladen werden.",
        goOn: "Sie können mit dem Bericht weiterarbeiten.",
        reload: "Laden Sie die Seite neu, um sie zu sehen.",
        again: "Erneut versuchen",
        close: "Schließen",
        shared: "Gemeinsame Ansichten"
    }
};

// the words for the views of a template store while they load and when they are missing
export function storeTexts(locale) {
    return STORE_TEXTS[languageOf(locale)];
}

/*
 * The labels for a report whose template store's views are loading or missing (status, as in
 * useStoreViews): the Views menu says so where it lists My views, and next to the title of the shared
 * views, as pivotkit leaves My views out of a menu that has shared views and no Save. inBrowser: My views
 * are kept in the browser; hasShared: the menu has shared views. Without them it has no title for the
 * shared views, so My views says it.
 */
export function storeLabels(labels, status, locale, { inBrowser, hasShared }) {
    if (status === "ready") return labels;
    const words = storeTexts(locale);
    const text = status === "failed" ? words.missing : words.loading;
    const sharedViews = `${labels?.sharedViews ?? words.shared} \u00b7 ${text}`;
    const myViews = inBrowser ? !hasShared && { noViewsStore: sharedViews, storeNote: sharedViews } : { noViews: text };
    return { ...labels, ...myViews, sharedViews };
}

// the notice above a report whose view (from a link) needs fields the server held back
export function withheldText(fields, locale) {
    const lang = languageOf(locale);
    const it = lang === "de" ? (fields.length > 1 ? "sie" : "es") : fields.length > 1 ? "them" : "it";
    const rel = fields.length > 1 ? "die" : "das";
    return WITHHELD_TEXTS[lang].replace("{list}", () => fields.join(", ")).replace("{it}", it).replace("{rel}", rel);
}
