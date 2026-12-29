import { createLabels } from "../../../shared/js/labels.js";

/** The component's own texts; -Labels replaces any of them. */
export const barcodeLabels = createLabels(
    { name: "Barcode", empty: "No entries", enlarge: "Enlarge", reduce: "Reduce", fullScreen: "Full screen", exitFullScreen: "Exit full screen" },
    { name: "Barcode", empty: "Keine Einträge", enlarge: "Vergrößern", reduce: "Verkleinern", fullScreen: "Vollbild", exitFullScreen: "Vollbild beenden" }
);
