import {
    azteccode, code128, code39, datamatrix, drawingSVG, ean13, ean8, gs1_128, gs1datamatrix, gs1qrcode, interleaved2of5, itf14,
    microqrcode, pdf417, qrcode, rationalizedCodabar, upca
} from "@bwip-js/browser";

/*
 * Draws a code with bwip-js and returns its shapes, so the component can show them in the app's colours
 * and the export can write them into a file. Without React, for the unit tests.
 *
 * Import each type by name: webpack leaves the other ones out of the bundle.
 */

// what bwip-js draws per module at the scale 2: a bar's width, or a square's side
const BAR = 2;
const SQUARE = 4;

/**
 * A text as bytes in the codewords of a DataMatrix (ISO/IEC 16022, Base 256), for bwip-js's option raw.
 * bwip-js 4.11.4 writes some texts beyond ASCII wrong, such as "Artikel 4711 €", when it changes between its modes.
 */
function dataMatrixBytes(value) {
    const bytes = [...new TextEncoder().encode(value)];
    const length = bytes.length < 250 ? [bytes.length] : [Math.floor(bytes.length / 250) + 249, bytes.length % 250];
    // 241 and 27: the text is UTF-8 (ECI 26); 231: bytes follow, each shifted by its place
    const start = [241, 27, 231];
    const shifted = [...length, ...bytes].map((byte, i) => (byte + ((149 * (start.length + i + 1)) % 255) + 1) % 256);
    return [...start, ...shifted].map((codeword) => `^${String(codeword).padStart(3, "0")}`).join("");
}

/** A type of New-UDBarcode: the function that draws it, and the empty margin its standard asks for, in modules. */
const line = (encode) => ({ encode, unit: BAR, quiet: [10, 2], text: true });
const matrix = (encode, quiet, more) => ({ encode, unit: SQUARE, quiet: [quiet, quiet], ...more });

export const TYPES = Object.freeze({
    QRCode: matrix(qrcode, 4, { level: true, logo: true, marks: true }),
    MicroQRCode: matrix(microqrcode, 2, { level: true, refuses: /[^\0-\x7f]/ }),
    DataMatrix: matrix(datamatrix, 2, { marks: true, codewords: dataMatrixBytes }),
    Aztec: matrix(azteccode, 2, { marks: true }),
    // rows of bars, so it is measured in them
    Pdf417: { encode: pdf417, unit: BAR, quiet: [4, 4], marks: true },
    Code128: { ...line(code128), refuses: /[^\0-\x7f]/ },
    Code39: line(code39),
    Codabar: line(rationalizedCodabar),
    Ean13: line(ean13),
    Ean8: line(ean8),
    UpcA: line(upca),
    Interleaved2of5: { ...line(interleaved2of5), refuses: /^(..)*.$/ },
    Itf14: line(itf14),
    Gs1Code128: line(gs1_128),
    Gs1DataMatrix: matrix(gs1datamatrix, 2),
    Gs1QRCode: matrix(gs1qrcode, 4, { level: true, logo: true, refuses: /%/ })
});

const LEVELS = Object.freeze({ Low: "L", Medium: "M", Quartile: "Q", High: "H" });

/** Set-UDBarcode can meet a code with a logo, whose covered part only High makes up for, or go to a Micro QR code, which has no High. */
function levelOf(type, errorCorrection, logo) {
    const level = logo && type.logo ? "High" : errorCorrection;
    if (!LEVELS[level]) return null;
    return { eclevel: level === "High" && !type.logo ? LEVELS.Quartile : LEVELS[level] };
}

/** The logo's place takes at most this part of a QR code's side: the error correction High makes up for it. */
const LOGO_PART = 0.25;

/**
 * The content as bwip-js takes it. It writes text as UTF-8; beyond ASCII a mark in the code says so (ECI 26),
 * or a scanner that does not guess reads other characters.
 */
function contentOf(type, value) {
    if (!type.marks || !/[^\0-\x7f]/.test(value)) return { text: value };
    if (type.codewords) return { text: type.codewords(value), raw: true };
    return { text: `^ECI000026${value.replaceAll("^", "^^")}`, parsefnc: true };
}

const attributes = (tag) => Object.fromEntries([...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, name, value]) => [name, value]));

/** bwip-js draws in black where -Options names no colour; that is the code's own colour. */
const colour = (value) => (value === undefined || /^#0+$/.test(value) ? "currentColor" : value);

/** The paths of bwip-js's picture, as the props of React's <path>. */
function pathsOf(svg) {
    if (/<(clipPath|g)\b/.test(svg)) throw new Error("bwip-js drew a shape this module does not show.");
    return [...svg.matchAll(/<path\b[^>]*>/g)].map(([tag]) => {
        const path = attributes(tag);
        const shape = { d: path.d, transform: path.transform };
        return path.stroke
            ? { ...shape, stroke: colour(path.stroke), strokeWidth: path["stroke-width"], fill: "none" }
            : { ...shape, fill: colour(path.fill), fillRule: path["fill-rule"] };
    });
}

/** The middle of a QR code that is left out for the logo: whole modules, an odd number as the code's side has. */
function logoPlace(width, height) {
    const modules = Math.floor((width / SQUARE) * LOGO_PART);
    const side = (modules % 2 ? modules : modules - 1) * SQUARE;
    return { x: (width - side) / 2, y: (height - side) / 2, side, margin: SQUARE / 2 };
}

/**
 * @param {{ type: string, value: string, errorCorrection?: string, noText?: boolean, logo?: boolean, options?: object }} code
 * @returns {{ box: number[], modules: number, matrix: boolean, text: boolean, paths: object[], logo: object | null }}
 *   box: x, y, width and height of the picture with its empty margin; modules: its width in bars or squares;
 *   text: its filled shapes are the letters below the bars, not a part of the code
 * @throws when the type cannot hold the value: PowerShell refuses it before, but Set-UDElement gets past that
 */
export function draw({ type: name, value, errorCorrection, noText, logo, options }) {
    const type = Object.hasOwn(TYPES, name) ? TYPES[name] : null;
    if (!type) throw new Error(`Unknown type ${name}.`);
    if (typeof value !== "string" || type.refuses?.test(value)) throw new Error(`${name} cannot hold this value.`);
    const svg = type.encode(
        {
            ...options,
            ...contentOf(type, value),
            scale: 2,
            ...(type.text && { includetext: !noText }),
            ...(type.level && levelOf(type, errorCorrection, logo))
        },
        drawingSVG()
    );
    const [width, height] = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/).slice(1).map(Number);
    const quiet = type.quiet.map((modules) => modules * type.unit);
    // turned by a quarter, the ends of the bars are above and below
    const [across, down] = /^[LR]$/.test(options?.rotate ?? "") ? quiet.toReversed() : quiet;
    return {
        box: [-across, -down, width + 2 * across, height + 2 * down],
        modules: (width + 2 * across) / type.unit,
        matrix: type.unit === SQUARE,
        text: Boolean(type.text),
        paths: pathsOf(svg),
        logo: logo && type.logo ? logoPlace(width, height) : null
    };
}
