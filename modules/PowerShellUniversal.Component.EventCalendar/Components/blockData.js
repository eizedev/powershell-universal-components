/*
 * The detail panel's blocks, as ConvertTo-UDEventCalendarData sends them: data only, never markup or
 * code. Each block is { label, kind, ... }:
 *   text     value: a string
 *   list     items: strings
 *   links    items: [{ text, url } | { text, action }]
 *   table    columns: strings, rows: arrays of cells
 *   history  runs: [{ value, state: "ok" | "slow" | "failed", label }], planned: number, unit: string
 * Anything else is dropped. React writes every value as text; a URL must pass safeUrl.
 */
const KINDS = new Set(["text", "list", "links", "table", "history"]);
const STATES = new Set(["ok", "slow", "failed"]);

const text = (v) => (v === null || v === undefined ? "" : String(v));

/**
 * A link target the panel may open: an app path ("/ops/assets/SRV1", not "//host"), or an http(s) or
 * mailto address. Everything else (javascript:, data:, relative tricks) is refused with null, also an
 * address with control characters: browsers drop tabs and line breaks, so "/\t/host" would open //host.
 * @param {unknown} url
 */
export function safeUrl(url) {
    if (typeof url !== "string") return null;
    const u = url.trim();
    // eslint-disable-next-line no-control-regex
    if (/[\u0000-\u001f\u007f]/.test(u)) return null;
    if (/^\/(?![/\\])/.test(u)) return u;
    return /^(https?:\/\/|mailto:)/i.test(u) ? u : null;
}

function link(item) {
    if (!item || typeof item !== "object") return null;
    const label = text(item.text);
    if (typeof item.action === "string" && item.action) return { text: label || item.action, action: item.action };
    const url = safeUrl(item.url);
    return url ? { text: label || url, url } : label ? { text: label } : null;
}

function history(block) {
    const runs = (Array.isArray(block.runs) ? block.runs : [])
        .map((r) => ({ value: Number(r && r.value), state: STATES.has(r && r.state) ? r.state : "ok", label: text(r && r.label) }))
        .filter((r) => Number.isFinite(r.value) && r.value >= 0);
    // null, missing or empty is no plan; Number(null) would read it as a plan of 0
    const planned = block.planned === null || block.planned === undefined || block.planned === "" ? NaN : Number(block.planned);
    return { runs, planned: Number.isFinite(planned) ? planned : null, unit: text(block.unit) };
}

/**
 * The blocks the panel shows, in their order; unknown or empty blocks are left out.
 * @param {unknown} details
 * @returns {Array<object>}
 */
export function normalizeBlocks(details) {
    if (!Array.isArray(details)) return [];
    const out = [];
    for (const b of details) {
        if (!b || typeof b !== "object" || !KINDS.has(b.kind)) continue;
        const label = text(b.label);
        if (b.kind === "text" && text(b.value) !== "") out.push({ label, kind: "text", value: text(b.value) });
        if (b.kind === "list") out.push({ label, kind: "list", items: (Array.isArray(b.items) ? b.items : []).map(text) });
        if (b.kind === "links") out.push({ label, kind: "links", items: (Array.isArray(b.items) ? b.items : []).map(link).filter(Boolean) });
        if (b.kind === "table") {
            const columns = (Array.isArray(b.columns) ? b.columns : []).map(text);
            const rows = (Array.isArray(b.rows) ? b.rows : []).map((r) => (Array.isArray(r) ? r : []).map(text));
            out.push({ label, kind: "table", columns, rows });
        }
        if (b.kind === "history") out.push({ label, kind: "history", ...history(b) });
    }
    // like an empty list, a history without runs (a job that never ran) is left out
    return out.filter((b) => b.kind === "text" ? true : (b.items || b.rows || b.runs || []).length > 0);
}

/** The details for an export: "Label: value" per block, values of a block joined by commas. */
export function blockSummary(blocks) {
    const value = (b) => {
        if (b.kind === "text") return b.value;
        if (b.kind === "list") return b.items.join(", ");
        if (b.kind === "links") return b.items.map((i) => i.text).join(", ");
        if (b.kind === "table") return b.rows.map((r) => r.join(" ")).join(", ");
        if (b.kind === "history") return b.runs.map((r) => r.value).join(", ");
        return "";
    };
    return blocks.map((b) => `${b.label}: ${value(b)}`).join("; ");
}

/** Every text of the blocks, for the search. */
export function blockText(blocks) {
    const parts = [];
    for (const b of blocks) {
        parts.push(b.label);
        if (b.kind === "text") parts.push(b.value);
        if (b.kind === "list") parts.push(...b.items);
        if (b.kind === "links") parts.push(...b.items.map((i) => i.text));
        if (b.kind === "table") parts.push(...b.columns, ...b.rows.flat());
    }
    return parts.join(" ");
}
