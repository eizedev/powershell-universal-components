import React from "react";
import Icon from "./Icon";
import { resolveColumn } from "../../../shared/js/columns.js";
import { formatter } from "../../../shared/js/formatters.js";
import { dateFormat, datesOf, daysOf } from "./dates.js";
import { typeOf } from "../../../shared/js/typeList.js";

/*
 * The table's columns: the module's own (title, start, end, days, progress, type) and those of the app's
 * rows (-Fields of ConvertTo-UDGanttData), with the labels and widths of -Columns.
 */

// widths of the module's columns in pixels: SVAR takes numbers; -Columns sets others
const WIDTHS = { title: 220, start: 96, end: 96, days: 64, progress: 120, type: 120 };
const DEFAULT = ["title", "start", "end"];
const FIELD_WIDTH = 120;
// how far a title without a width of its own gives way, so that the other columns show whole
const TITLE_MIN = 160;

/** The first column takes what the others leave; where they do not fit, a title without a width gives way, then the table scrolls. */
export function fitColumns(columns, width) {
    const [first, ...others] = columns;
    const over = columns.reduce((sum, c) => sum + c.width, 0) - width;
    if (over <= 0) return [{ ...first, flexgrow: 1 }, ...others];
    return columns.map(({ shrinks, ...c }) => (shrinks ? { ...c, width: Math.max(TITLE_MIN, c.width - over) } : c));
}

/** The roadmap's columns: the title beside the plan's table, all of -Columns where it is the only view. */
export function roadmapColumns(columns, only) {
    const list = Array.isArray(columns) ? columns : [];
    const title = list.find((c) => String(c.name).toLowerCase() === "title") ?? { name: "title" };
    return only && list.length ? list : [title];
}

/** The value of one of the app's own columns (-Fields). */
export function fieldValue(fields, name) {
    return fields?.[resolveColumn(name, Object.keys(fields || {}))] ?? "";
}

/** The title in the table, which a screen reader reads: the bars are hidden from it. */
function titleCell(labels) {
    return function Title({ row }) {
        return <>{row.broken && <span className="udgt-sign" title={labels.brokenTask}><Icon name="warning" /><span className="udgt-sr">{labels.brokenTask}: </span></span>}{row.type === "summary" ? <span className="udgt-phase">{row.text}</span> : row.text}</>;
    };
}

function Progress({ row }) {
    return row.type === "milestone" ? null : (
        <span className="udgt-meter"><span className="udgt-meter-bar" aria-hidden="true"><i style={{ width: `${row.progress}%` }} /></span>{`${row.progress} %`}</span>
    );
}

function cellOf(name, { types, locale, labels }) {
    const format = dateFormat(locale);
    return {
        title: { id: "text", getter: (row) => row.text, cell: titleCell(labels) },
        start: { id: "start", template: (_v, row) => format(datesOf(row).start) },
        end: { id: "end", template: (_v, row) => format(datesOf(row).end) },
        days: { id: "days", align: "end", getter: (row) => daysOf(datesOf(row)) ?? "" },
        progress: { id: "progress", cell: Progress },
        type: { id: "category", getter: (row) => typeOf(types, row.category)?.label ?? row.category }
    }[name];
}

/** A column of the app's own; sorted by its value, shown in its format (shared/js/formatters.js). */
function fieldCell(column, locale) {
    const value = (row) => fieldValue(row.fields, column.name);
    const format = formatter(column.format, locale);
    return { id: `field-${String(column.name).toLowerCase()}`, getter: value, ...(format ? { template: (_v, row) => (value(row) === "" ? "" : format(value(row))) } : {}) };
}

/**
 * SVAR's columns.
 * @param {Array<{name: string, label?: string, width?: number, align?: string, format?: string}> | null} columns -Columns
 * @param {{ types: object[], labels: Record<string, string>, locale: string, menu: boolean }} context
 */
export function tableColumns(columns, context) {
    const list = Array.isArray(columns) && columns.length ? columns : DEFAULT.map((name) => ({ name }));
    return list.map((c) => {
        const name = String(c.name).toLowerCase();
        const own = cellOf(name, context) ?? fieldCell(c, context.locale);
        return {
            sort: true, resize: true, align: "start", ...own,
            header: c.label || context.labels[name] || c.name,
            width: Number(c.width) || WIDTHS[name] || FIELD_WIDTH,
            ...(name === "title" && !Number(c.width) ? { shrinks: true } : {}),
            ...(c.align ? { align: c.align } : {})
        };
    });
}
