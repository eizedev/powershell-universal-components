import { isFailure, notRun, partsOf } from "../../../shared/js/endpointAnswer.js";

/**
 * The verdict of -OnCheck: $false or a text keeps the reader on the step, the text says why.
 * @returns {{ ok: boolean, message?: string, failed?: boolean }}
 */
export function verdictOf(answer) {
    if (isFailure(answer) || notRun(answer)) return { ok: false, failed: true };
    const last = partsOf(answer).filter((part) => part !== "").at(-1);
    if (last === false) return { ok: false };
    return typeof last === "string" ? { ok: false, message: last } : { ok: true };
}
