import { toCsv, toXlsxBytes, download, safeFileName } from "../../../shared/js/exporter.js";
import { toIcs } from "./ics.js";
import { blockSummary } from "../../../shared/js/blockData.js";
import { wallClock } from "./events.js";

/*
 * Export of the events a reader sees (search and type filter applied, the visible range) as JSON,
 * CSV, XLSX (the exporter shared with the ECharts module) or ICS. Built in the browser; nothing goes to
 * the server.
 */
export const EXPORT_FORMATS = Object.freeze(["json", "csv", "xlsx", "ics"]);

const COLUMNS = [
    { field: "id", title: "Id", type: "text" },
    { field: "title", title: "Title", type: "text" },
    { field: "start", title: "Start", type: "datetime" },
    { field: "end", title: "End", type: "datetime" },
    { field: "allDay", title: "All day", type: "boolean" },
    { field: "resources", title: "Resources", type: "text" },
    { field: "type", title: "Type", type: "text" },
    { field: "details", title: "Details", type: "text" }
];

/** One flat row per event: wall-clock dates, resource titles, the detail texts in one column. */
export function exportRows(events, resourceTitle, typeLabel) {
    return events.map((e) => {
        const x = e.extendedProps || {};
        return {
            id: e.id,
            title: e.title,
            start: wallClock(e.start),
            end: wallClock(e.end),
            allDay: e.allDay === true,
            resources: (e.resourceIds || []).map((id) => resourceTitle(String(id))).join(", "),
            type: typeLabel(x.type),
            details: blockSummary(x.details || []).replace(/\s+/g, " ").trim()
        };
    });
}

/**
 * One record per event for JSON, with the structure of the data: the subtitle, the resources' ids and
 * titles, and the detail blocks as they are (fields, lists, links, tables, run history).
 */
export function exportRecords(events, resourceTitle, typeLabel) {
    return events.map((e) => {
        const x = e.extendedProps || {};
        const resourceIds = (e.resourceIds || []).map(String);
        return {
            id: e.id,
            title: e.title,
            subtitle: x.subtitle || "",
            start: wallClock(e.start),
            end: wallClock(e.end),
            allDay: e.allDay === true,
            resourceIds,
            resources: resourceIds.map(resourceTitle),
            type: typeLabel(x.type),
            details: x.details || []
        };
    });
}

/**
 * The file of one format.
 * @returns {{name: string, data: string | Uint8Array, mime: string}}
 */
export function exportFile(format, events, { fileName, locale, timeZone, resourceTitle, typeLabel }) {
    const name = safeFileName(fileName, "calendar");
    const rows = exportRows(events, resourceTitle, typeLabel);
    if (format === "json") return { name: `${name}.json`, data: JSON.stringify(exportRecords(events, resourceTitle, typeLabel), null, 2), mime: "application/json" };
    if (format === "csv") return { name: `${name}.csv`, data: toCsv(rows, COLUMNS, locale), mime: "text/csv;charset=utf-8" };
    if (format === "xlsx") return { name: `${name}.xlsx`, data: toXlsxBytes(rows, COLUMNS, name), mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" };
    const ics = events.map((e, i) => ({ id: e.id, title: e.title, start: e.start, end: e.end, allDay: e.allDay, description: rows[i].details }));
    return { name: `${name}.ics`, data: toIcs(ics, { timeZone }), mime: "text/calendar;charset=utf-8" };
}

/** Offers the file of one format for download. */
export function exportEvents(format, events, options) {
    const file = exportFile(format, events, options);
    download(file.name, file.data, file.mime);
}
