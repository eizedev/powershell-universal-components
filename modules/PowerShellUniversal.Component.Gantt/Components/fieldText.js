import { formatter } from "../../../shared/js/formatters.js";
import { dateFormat, parseOnlyDate } from "./dates.js";

/**
 * The text of a column of the app's own. A date shows the day it is written with, as the chart's own dates do,
 * also in the formats date, datetime and time; without a format it looks like them.
 * @returns {(value: unknown) => unknown}
 */
export function fieldText(spec, locale) {
    const format = formatter(spec, locale);
    const day = dateFormat(locale);
    return (value) => {
        const date = parseOnlyDate(value);
        if (value === "" || (!date && !format)) return value;
        if (!format) return day(value);
        return format(date && /^\s*(date|time)/i.test(spec) ? date : value);
    };
}
