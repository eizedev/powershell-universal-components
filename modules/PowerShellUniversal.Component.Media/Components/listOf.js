/** A list also for one entry or none: PSU may send a list of one as the entry itself. */
export const listOf = (value) => (Array.isArray(value) ? value : value ? [value] : []);
