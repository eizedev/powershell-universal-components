/*
 * What a script answered, as PSU hands it to the browser: nothing, text, an object, a list, or PSU's
 * record of a script that failed.
 */

/** What an endpoint returned: JSON text, an object or nothing. Text that is no JSON stays text. */
export function parseAnswer(answer) {
    if (typeof answer !== "string") return answer ?? null;
    try {
        return JSON.parse(answer);
    } catch {
        return answer;
    }
}

const listOf = (answer) => (Array.isArray(answer) ? answer.flat(Infinity) : [answer]).filter((part) => part !== null && part !== undefined);

/** Whether an answer is PSU's record of a script that failed ({ type: "error", errorRecords }). */
export const isFailure = (answer) => listOf(answer).some((part) => part.type === "error" && "errorRecords" in part);

/**
 * The errors in an answer: New-UDSurveyError.
 * @param {{ validation?: boolean }} options in a check of a step also PSU's New-UDValidationResult, whose
 * message belongs to the whole step. -OnFinish may put out any object with a "valid" of its own: its work
 * is done, and an error would make the reader send again.
 * @returns {{ field: string, message: string }[]}
 */
export function errorsIn(answer, { validation = false } = {}) {
    return listOf(answer).flatMap((part) => {
        if (part.type === "ud-survey-error") return [{ field: String(part.field ?? ""), message: String(part.message ?? "") }];
        if (validation && part.valid === false && "validationError" in part) return [{ field: "", message: String(part.validationError ?? "") }];
        return [];
    });
}

// New-UDElement and New-UDHtml; every other component of PSU and of a module says isPlugin
const BUILT_IN = ["element", "rawHtml"];

/**
 * The PSU components in an answer, or null when there are none: anything else a script returned is ignored,
 * also a hashtable that happens to have a key "type".
 */
export function componentsIn(answer) {
    const found = listOf(answer).filter((part) => typeof part.type === "string" && (part.isPlugin === true || BUILT_IN.includes(part.type)));
    return found.length ? found : null;
}

/** Runs an endpoint prop and parses its answer; a rejected call counts as a failed script. */
export async function callEndpoint(endpoint, payload) {
    if (typeof endpoint !== "function") return null;
    try {
        return parseAnswer(await endpoint(payload));
    } catch {
        return { type: "error", errorRecords: [] };
    }
}
