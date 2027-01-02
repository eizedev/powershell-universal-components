import * as answers from "../../../shared/js/endpointAnswer.js";
import { parseJson } from "./reserved.js";

const { partsOf } = answers;
export const { isFailure, notRun } = answers;

/** What an endpoint returned, without the keys a form must not carry (reserved.js). */
export const parseAnswer = (answer) => answers.parseAnswer(answer, parseJson);

/** Runs an endpoint prop and parses its answer the same way; a rejected call counts as a failed script. */
export const callEndpoint = (endpoint, payload) => answers.callEndpoint(endpoint, payload, parseJson);

// what New-UDValidationResult puts out on PSU 2026.2 and 2026.3, also without a message of its own
const VALIDATION_RESULT = "activeStep,context,disablePrevious,valid,validationError";
const isValidationResult = (part) => typeof part === "object" && Object.keys(part).sort().join() === VALIDATION_RESULT;

/**
 * The errors in an answer: New-UDSurveyError, and PSU's New-UDValidationResult, whose message belongs to
 * the whole step. Any other object is output of the script, also with a "valid" of its own.
 * @returns {{ field: string, message: string }[]}
 */
export function errorsIn(answer) {
    return partsOf(answer).flatMap((part) => {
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
    const found = partsOf(answer).filter((part) => typeof part.type === "string" && (part.isPlugin === true || BUILT_IN.includes(part.type)));
    return found.length ? found : null;
}
