/*
 * The two ways ISO 8601 writes a date in the data, and the way PowerShell's dates arrive. Any other text is
 * no date: JavaScript's Date reads "Phase 2" as 1 February 2001.
 */
export const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
export const ISO_DATE_TIME = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/i;

/**
 * A date text as ms since 1970, NaN for a text that is none. A day without a time is that day for every
 * reader: JavaScript reads it as midnight UTC, the evening before west of Greenwich.
 * @param {string} text
 */
export const dateMs = (text) => Date.parse(ISO_DAY.test(text) ? `${text}T00:00:00` : text);
