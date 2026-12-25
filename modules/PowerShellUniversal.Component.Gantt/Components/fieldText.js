import { formatter } from "../../../shared/js/formatters.js";
import { dateFormat, parseDate } from "./dates.js";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?)?$/;

/**
 * The text of a column of the app's own. A date shows the day it is written with, as the chart's own dates do,
 * also in the formats date, datetime and time; without a format it looks like them.
 * @returns {(value: unknown) => unknown}
 */
export function fieldText(spec, locale) {
    const format = formatter(spec, locale);
    const day = dateFormat(locale);
    return (value) => {
        const date = typeof value === "string" && ISO_DATE.test(value) ? parseDate(value) : null;
        if (value === "" || (!date && !format)) return value;
        if (!format) return day(value);
        return format(date && /^(date|time)/i.test(spec) ? date : value);
    };
}
