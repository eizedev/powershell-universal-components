import { FONT_SIZES } from "./look.js";

// the widths of characters in Arial, Helvetica and Roboto, in em, by group; the first group that matches counts
const WIDTHS = [[/[iljtfI.,:;'|! ]/, 0.28], [/[r()-]/, 0.34], [/[mwM]/, 0.83], [/[W%]/, 0.94], [/\p{Lu}/u, 0.68], [/[\u2e80-\uffef]/, 1]];
const OTHER = 0.56;
const estimated = (text, fontSize) => fontSize * [...text].reduce((sum, c) => sum + (WIDTHS.find(([chars]) => chars.test(c))?.[1] ?? OTHER), 0);

// Text is measured in the size it is drawn in: the system font of Apple's devices sets small text wider than
// large text. A width per pixel of size (a size of 1) is taken from the smallest text a chart draws.
const SMALLEST = FONT_SIZES.cell;
let context;
let measured = estimated;

/** Runs a function in which the widths are those of this font family, measured by the browser; without one they are estimated. */
export function inFont(family, run) {
    context ??= globalThis.document?.createElement("canvas").getContext?.("2d") ?? null;
    const before = measured;
    if (context) {
        const known = new Map();
        measured = (text, fontSize) => {
            const size = Math.max(SMALLEST, fontSize);
            const key = `${size} ${text}`;
            if (!known.has(key)) {
                context.font = `${size}px ${family || "sans-serif"}`;
                known.set(key, context.measureText(text).width / size);
            }
            return known.get(key) * fontSize;
        };
    }
    try {
        return run();
    } finally {
        measured = before;
    }
}

/** How wide a line of text is in px, before it is drawn (inFont says in which font). */
export function textWidth(text, fontSize) {
    return measured(String(text ?? ""), fontSize);
}

// a loop: Math.max(...widths) overflows the call stack for the names of a large chart
export const widest = (texts, fontSize) => texts.reduce((most, text) => Math.max(most, textWidth(text, fontSize)), 0);

/** The words of the texts: what a line break cannot split. A no-break space, as in "12 500 €", holds a word together. */
export const wordsOf = (texts) => texts.flatMap((text) => String(text ?? "").split(/[ \t\r\n]+/));

/** The lines of a text in a width, broken at its spaces only: a word that is too long keeps its line. Its own line breaks stay. */
export function linesIn(text, width, fontSize) {
    return String(text ?? "").split("\n").flatMap((line) => {
        const lines = [];
        for (const word of wordsOf([line])) {
            const longer = lines.length > 0 ? `${lines.at(-1)} ${word}` : word;
            if (lines.length > 0 && textWidth(longer, fontSize) <= width) lines[lines.length - 1] = longer;
            else lines.push(word);
        }
        return lines;
    });
}
