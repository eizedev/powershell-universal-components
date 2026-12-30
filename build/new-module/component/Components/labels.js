import { createLabels } from "../../../shared/js/labels.js";

/** The component's own texts; -Labels replaces any of them. */
export const sampleLabels = createLabels(
    { name: "Sample", empty: "No entries", enlarge: "Enlarge", reduce: "Reduce", fullScreen: "Full screen", exitFullScreen: "Exit full screen" },
    { name: "Sample", empty: "Keine Einträge", enlarge: "Vergrößern", reduce: "Verkleinern", fullScreen: "Vollbild", exitFullScreen: "Vollbild beenden" }
);
