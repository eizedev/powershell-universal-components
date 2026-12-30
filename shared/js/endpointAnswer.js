/*
 * What a script answered, as PSU hands it to the browser: nothing, text, an object, a list, or PSU's
 * record of a script that failed.
 */

/** What an endpoint returned: JSON text, an object or nothing. Text that is no JSON stays text. */
export function parseAnswer(answer, parse = JSON.parse) {
    if (typeof answer !== "string") return answer ?? null;
    try {
        return parse(answer);
    } catch {
        return answer;
    }
}

/** The parts of an answer, also of one or none. */
export const partsOf = (answer) => (Array.isArray(answer) ? answer.flat(Infinity) : [answer]).filter((part) => part !== null && part !== undefined);

/** Whether an answer is PSU's record of a script that failed ({ type: "error", errorRecords }). */
export const isFailure = (answer) => partsOf(answer).some((part) => part.type === "error" && "errorRecords" in part);

/**
 * Whether PSU answered without running the script: a page it no longer knows (it keeps only the
 * pages a session used last), or a reader whose sign-in ended, gets an empty object. A script's own object always
 * arrives inside an array.
 */
export const notRun = (answer) => Boolean(answer && typeof answer === "object" && !Array.isArray(answer) && !Object.keys(answer).length);

/**
 * The rows a script returned. PSU sends a script's output as one array, so the one array a
 * ConvertTo-UD*Data command returns arrives inside another: nested arrays are joined into one list.
 */
export const rowsOf = (answer) => (Array.isArray(answer) ? answer.flat() : []);

/** Runs an endpoint prop and parses its answer; a rejected call counts as a failed script. */
export async function callEndpoint(endpoint, payload, parse = JSON.parse) {
    if (typeof endpoint !== "function") return null;
    try {
        return parseAnswer(await endpoint(payload), parse);
    } catch {
        return { type: "error", errorRecords: [] };
    }
}
