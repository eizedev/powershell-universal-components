/** Whether the reader asked for less motion. */
export const prefersStillness = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
