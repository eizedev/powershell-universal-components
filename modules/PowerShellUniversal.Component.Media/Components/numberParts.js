import { formatter, parseFormat } from "../../../shared/js/formatters.js";

/*
 * What NumberFlow needs to roll a number: a value and the options of Intl.NumberFormat. The names are
 * those of shared/js/formatters.js, which writes everything else (bytes, durations, dates, texts).
 */
const currency = (code) => ({ style: "currency", currency: (code || "EUR").toUpperCase() });
const OPTIONS = {
    integer: () => ({ maximumFractionDigits: 0 }),
    number: (arg, decimals) => (decimals === undefined ? { maximumFractionDigits: 2 } : { minimumFractionDigits: decimals, maximumFractionDigits: decimals }),
    currency,
    percent: (arg, decimals) => ({ style: "percent", maximumFractionDigits: decimals ?? 1 }),
    percent100: (arg, decimals) => ({ style: "percent", maximumFractionDigits: decimals ?? 1 }),
    compact: () => ({ notation: "compact", maximumFractionDigits: 1 }),
    compactcurrency: (arg) => ({ ...currency(arg), notation: "compact", maximumFractionDigits: 1 })
};
const DATES = ["date", "datetime", "time"];

function knownOptions(options, locale) {
    try {
        new Intl.NumberFormat(locale, options);
        return options;
    } catch {
        return null;
    }
}

/**
 * How to show a value: { value, options } for a number that can roll, { text } for anything else.
 * @param {unknown} value
 * @param {string | undefined} format a name of shared/js/formatters.js, by default "number"
 * @param {string} locale
 */
export function numberParts(value, format, locale) {
    const spec = parseFormat(format) || { name: "number" };
    // a date arrives as ISO text
    if (DATES.includes(spec.name) && value) return { text: formatter(format, locale)(value) };
    const number = value === null || value === undefined || value === "" ? NaN : Number(value);
    if (!Number.isFinite(number)) return { text: value === null || value === undefined || value === "" ? "–" : String(value) };
    const decimals = /^\d+$/.test(spec.arg ?? "") ? Number(spec.arg) : undefined;
    const options = OPTIONS[spec.name] && knownOptions(OPTIONS[spec.name](spec.arg, decimals), locale);
    if (!options) return { text: formatter(format, locale)(value) };
    return { value: spec.name === "percent100" ? number / 100 : number, options };
}

/** How many characters the value and the texts around it take, for the size that fits its card; undefined for a text, which wraps. */
export function lengthOf({ value, format, prefix = "", suffix = "" }, locale) {
    const parts = numberParts(value, format, locale);
    if (parts.text !== undefined) return undefined;
    return `${prefix ?? ""}${new Intl.NumberFormat(locale, parts.options).format(parts.value)}${suffix ?? ""}`.length;
}

/** "up", "down" or "same", and whether that is good news. */
export function trendOf(change, lowerIsBetter) {
    const n = Number(change);
    if (!Number.isFinite(n) || n === 0) return { direction: "same", tone: "neutral" };
    return { direction: n > 0 ? "up" : "down", tone: n > 0 === !lowerIsBetter ? "good" : "bad" };
}
