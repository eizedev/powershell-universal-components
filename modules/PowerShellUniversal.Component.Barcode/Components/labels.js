import { createLabels } from "../../../shared/js/labels.js";

/** The component's own texts; -Labels replaces any of them. */
export const barcodeLabels = createLabels(
    {
        export: "Save as picture", exportPng: "A picture for documents and labels", exportSvg: "Sharp at every size, for print",
        fullScreen: "Full screen", exitFullScreen: "Exit full screen", failed: "This code cannot be shown.", exportFailed: "The picture could not be saved."
    },
    {
        export: "Als Bild speichern", exportPng: "Ein Bild für Dokumente und Etiketten", exportSvg: "Scharf in jeder Größe, für den Druck",
        fullScreen: "Vollbild", exitFullScreen: "Vollbild beenden", failed: "Dieser Code kann nicht angezeigt werden.", exportFailed: "Das Bild konnte nicht gespeichert werden."
    }
);

/** How a reader knows the types; the same in every language. */
export const TYPE_NAMES = Object.freeze({
    QRCode: "QR code", MicroQRCode: "Micro QR code", DataMatrix: "DataMatrix", Aztec: "Aztec", Pdf417: "PDF417", Code128: "Code 128", Code39: "Code 39",
    Codabar: "Codabar", Ean13: "EAN-13", Ean8: "EAN-8", UpcA: "UPC-A", Interleaved2of5: "Interleaved 2 of 5", Itf14: "ITF-14", Gs1Code128: "GS1-128",
    Gs1DataMatrix: "GS1 DataMatrix", Gs1QRCode: "GS1 QR code"
});
