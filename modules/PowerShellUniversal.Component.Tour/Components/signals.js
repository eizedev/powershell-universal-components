/*
 * What the module's components tell each other in the page, without the server: "start" (a checklist or a
 * hint starts a tour) and "ended" (a tour ended, so its checklist item may be done).
 */
const NAME = "psu-tour";

export const signal = (type, detail) => window.dispatchEvent(new CustomEvent(`${NAME}:${type}`, { detail }));

/** Runs handle(detail) for each signal of a type; returns the function that ends it. */
export function onSignal(type, handle) {
    const listener = (event) => handle(event.detail);
    window.addEventListener(`${NAME}:${type}`, listener);
    return () => window.removeEventListener(`${NAME}:${type}`, listener);
}
