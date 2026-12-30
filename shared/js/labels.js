/*
 * The texts of a component's own controls in English and German; -Labels replaces any of them. Other
 * languages show the English ones.
 */
function isLocale(locale) {
    try {
        return Boolean(locale) && Intl.getCanonicalLocales(locale).length === 1;
    } catch {
        return false;
    }
}

/** The locale of a component: -Locale, or the browser's when there is none or it is not one. */
export const localeOf = (locale) => (isLocale(locale) ? locale : (typeof navigator !== "undefined" && navigator.language) || "en-US");

/**
 * The lookup of a module's texts.
 * @param {Record<string, string>} english every text by its name
 * @param {Record<string, string>} german the same names
 * @returns {(locale: string | undefined, own: Record<string, unknown> | null | undefined) => Record<string, string>}
 *   the texts for a locale, with those of -Labels, whose keys PSU may send in any case
 */
export function createLabels(english, german) {
    const keys = Object.keys(english);
    return (locale, own) => {
        const labels = { ...(/^de\b/i.test(localeOf(locale)) ? german : english) };
        for (const [key, value] of Object.entries(own || {})) {
            const name = keys.find((k) => k.toLowerCase() === key.toLowerCase());
            if (name && value) labels[name] = String(value);
        }
        return labels;
    };
}

/** "Slide {number} of {count}" with the values filled in. */
export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (all, key) => (key in values ? String(values[key]) : all));
