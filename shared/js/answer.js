/*
 * What an endpoint of an app (-LoadEvents, -DetailContent, -OnDelete) answered, as PSU hands it to the browser.
 */

/**
 * The rows an endpoint returned. PSU sends a script block's output as one array, so the one array
 * a ConvertTo-UD*Data command returns arrives inside another: nested arrays are joined into one list.
 */
export function answerRows(answer) {
    const parsed = parseAnswer(answer);
    return Array.isArray(parsed) ? parsed.flat() : [];
}

/** Whether an endpoint's answer is PSU's record of a script that failed ({ type: "error", errorRecords }). */
export function isError(parsed) {
    const first = Array.isArray(parsed) ? parsed[0] : parsed;
    return Boolean(first && typeof first === "object" && first.type === "error" && "errorRecords" in first);
}

/**
 * Whether PSU answered without running the script: a page it no longer knows (it keeps the pages of a
 * session used last) gets an empty object. A script's own output always arrives inside an array.
 */
export function notRun(parsed) {
    return Boolean(parsed && typeof parsed === "object" && !Array.isArray(parsed) && !Object.keys(parsed).length);
}

/** Whether the script of a called endpoint failed (PSU's error record); a rejected call counts as failed. */
export function endpointFailed(call) {
    return Promise.resolve(call).then((answer) => isError(parseAnswer(answer)), () => true);
}

/** What an endpoint returned: PSU hands it over as JSON text, an object or nothing. */
export function parseAnswer(answer) {
    if (typeof answer !== "string") return answer ?? null;
    try {
        return JSON.parse(answer);
    } catch {
        return null;
    }
}
