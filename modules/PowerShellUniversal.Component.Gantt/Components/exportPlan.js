import { toCsv, toXlsxBytes, download, safeFileName } from "../../../shared/js/exporter.js";
import { blockSummary } from "../../../shared/js/blockData.js";
import { resolveColumn } from "../../../shared/js/columns.js";
import { typeOf } from "../../../shared/js/typeList.js";
import { datesOf, daysOf } from "./dates.js";
import { linkPayload, taskPayload } from "./tasks.js";

/*
 * Export of the tasks a reader sees (search and type filter applied, closed branches included) as XLSX,
 * CSV (the exporter the modules share) or JSON. Built in the browser; nothing goes to the server.
 */
export const EXPORT_FORMATS = Object.freeze(["xlsx", "csv", "json"]);

/** The address of the JSON's schema: a new version gets a new file (docs/gantt/export.md). */
export const SCHEMA = "https://powershell-universal-components.eize.dev/gantt/plan-1.schema.json";

/** The rows' own columns (-Fields), each name once. */
const fieldNames = (tasks) => [...new Set(tasks.flatMap((t) => Object.keys(t.fields || {})))];

/** The progress a reader sees: a milestone has none, and a phase without its own that of its tasks. */
const progressOf = (t) => ((t.kind ?? t.type) === "milestone" ? null : t.progress);

/** One flat row per task and the columns' definition, for a table; the names of tasks the filter hides come from the whole `plan`. */
export function exportTable(tasks, links, { types, labels, columns, plan }) {
    const titles = new Map((plan ?? tasks).map((t) => [t.id, t.text]));
    const fields = fieldNames(tasks);
    const label = (name) => {
        const given = (columns || []).find((c) => resolveColumn(c.name, [name]));
        return given?.label || given?.name || name;
    };
    const whole = tasks.every((t) => daysOf(datesOf(t)) !== null || (datesOf(t).start ?? "").length === 10);
    const type = whole ? "date" : "datetime";
    const definition = [
        { field: "id", title: "Id", type: "text" }, { field: "title", title: labels.title, type: "text" },
        { field: "type", title: labels.type, type: "text" }, { field: "kind", title: labels.kind, type: "text" },
        { field: "start", title: labels.start, type }, { field: "end", title: labels.end, type },
        { field: "days", title: labels.days, type: "integer" }, { field: "progress", title: `${labels.progress} (%)`, type: "integer" },
        { field: "parent", title: labels.parent, type: "text" }, { field: "dependsOn", title: labels.dependsOn, type: "text" },
        ...fields.map((f, i) => ({ field: `field${i}`, title: label(f) })),
        { field: "details", title: labels.details, type: "text" }
    ];
    const rows = tasks.map((t) => {
        const p = taskPayload(t);
        return {
            id: p.id, title: p.title, type: typeOf(types, p.type)?.label ?? p.type, kind: labels[p.kind], start: p.start, end: p.end, days: daysOf(p),
            progress: progressOf(t), parent: titles.get(p.parent) ?? "",
            dependsOn: links.filter((l) => l.target === t.id).map((l) => titles.get(l.source) ?? l.source).join(", "),
            ...Object.fromEntries(fields.map((f, i) => [`field${i}`, t.fields?.[f] ?? null])),
            details: blockSummary(t.blocks || []).replace(/\s+/g, " ").trim()
        };
    });
    return { rows, definition };
}

/**
 * The plan as data: the structure plan-1.schema.json describes. Dates are those PowerShell sent, a whole
 * day as yyyy-MM-dd with the last day as the end.
 */
export function exportDocument(tasks, links, { title, locale, view, types, markers, holidays, now }) {
    const dates = tasks.map(datesOf).flatMap((d) => [d.start, d.end ?? d.start]).filter(Boolean).sort();
    const ids = new Set(tasks.map((t) => t.id));
    const dated = (list) => (Array.isArray(list) ? list : []).map((m) => ({ date: String(m.date), text: String(m.text ?? "") }));
    return {
        $schema: SCHEMA, version: 1, title, exported: now.toISOString(), locale, view,
        start: dates[0] ?? null, end: dates.at(-1) ?? null,
        types: types.map((t) => ({ name: t.name, label: t.label })),
        tasks: tasks.map((t) => {
            const p = taskPayload(t);
            return { ...p, progress: progressOf(t), parent: ids.has(p.parent) ? p.parent : null, fields: t.fields || {}, details: t.blocks || [] };
        }),
        links: links.map(linkPayload), markers: dated(markers), holidays: dated(holidays)
    };
}

/** @returns {{name: string, data: string | Uint8Array, mime: string}} the file of one format */
export function exportFile(format, tasks, links, options) {
    const name = safeFileName(options.fileName, "plan");
    if (format === "json") {
        // links to a task the filter hides would lead nowhere
        const ids = new Set(tasks.map((t) => t.id));
        const shown = links.filter((l) => ids.has(l.source) && ids.has(l.target));
        return { name: `${name}.json`, data: JSON.stringify(exportDocument(tasks, shown, { ...options, title: options.fileName || options.labels.chart }), null, 2), mime: "application/json" };
    }
    const { rows, definition } = exportTable(tasks, links, options);
    if (format === "csv") return { name: `${name}.csv`, data: toCsv(rows, definition, options.locale), mime: "text/csv;charset=utf-8" };
    return { name: `${name}.xlsx`, data: toXlsxBytes(rows, definition, name), mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" };
}

/** Offers the file of one format for download. */
export function exportPlan(format, tasks, links, options) {
    const file = exportFile(format, tasks, links, options);
    download(file.name, file.data, file.mime);
}
