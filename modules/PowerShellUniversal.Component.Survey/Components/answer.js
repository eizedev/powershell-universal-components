import { parseJson } from "./reserved.js";

/*
 * What a script answered, as PSU hands it to the browser: nothing, text, an object, a list, or PSU's
 * record of a script that failed.
 */

/** What an endpoint returned: JSON text, an object or nothing. Text that is no JSON stays text. */
export function parseAnswer(answer) {
    if (typeof answer !== "string") return answer ?? null;
    try {
        return parseJson(answer);
    } catch {
        return answer;
    }
}

const listOf = (answer) => (Array.isArray(answer) ? answer.flat(Infinity) : [answer]).filter((part) => part !== null && part !== undefined);

/** Whether an answer is PSU's record of a script that failed ({ type: "error", errorRecords }). */
export const isFailure = (answer) => listOf(answer).some((part) => part.type === "error" && "errorRecords" in part);

// what New-UDValidationResult puts out on PSU 2026.2 and 2026.3, also without a message of its own
const VALIDATION_RESULT = "activeStep,context,disablePrevious,valid,validationError";
const isValidationResult = (part) => typeof part === "object" && Object.keys(part).sort().join() === VALIDATION_RESULT;

/**
 * The errors in an answer: New-UDSurveyError, and PSU's New-UDValidationResult, whose message belongs to
 * the whole step. Any other object is output of the script, also with a "valid" of its own.
 * @returns {{ field: string, message: string }[]}
 */
export function errorsIn(answer) {
    return listOf(answer).flatMap((part) => {
        if (part.type === "ud-survey-error") return [{ field: String(part.field ?? ""), message: String(part.message ?? "") }];
        if (isValidationResult(part) && part.valid === false) return [{ field: "", message: String(part.validationError ?? "") }];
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
