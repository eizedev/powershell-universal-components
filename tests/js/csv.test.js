// The CSV export's guard against formulas (shared/js/csvLine.js), read as a spreadsheet reads the file:
// at the file's separator and at every other one it may split at. The readers and the list of texts are
// pivotkit's (csv-line.test.js and libreoffice-csv.js in pivotkit-core). Run: node --test tests/js/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { csvSeparator, toCsv } from "../../shared/js/exporter.js";
import { guardedFirstLine, guardedLine } from "../../shared/js/csvLine.js";
import { libreOfficeCells } from "./libreoffice-csv.js";

/** Texts with what a file holds of them, the same list as in pivotkit. */
const VALUES = JSON.parse(readFileSync(new URL("./formula-guard-values.json", import.meta.url), "utf8"));

/**
 * The cells a program reads. A quote opens a quoted cell at the start of a cell, for `blanks` also
 * after blanks. `keepsBreaks` is false for a program that ends a line inside quotes too.
 */
function cellsOf(file, separators, { blanks = false, keepsBreaks = true } = {}) {
    const cells = [];
    for (let i = 0; i < file.length; i++) {
        let cell = "";
        let opened = false;
        for (; i < file.length && !separators.includes(file[i]) && !/[\r\n]/.test(file[i]); i++) {
            if (file[i] !== '"' || opened || !(cell === "" || (blanks && cell.trim() === ""))) {
                cell += file[i];
                continue;
            }
            opened = true;
            cell = "";
            for (i++; i < file.length && (keepsBreaks || !/[\r\n]/.test(file[i])); i++) {
                if (file[i] !== '"') cell += file[i];
                else if (file[i + 1] === '"') cell += file[i++];
                else break;
            }
            if (!keepsBreaks && /[\r\n]/.test(file[i])) break;
        }
        cells.push(cell);
    }
    return cells;
}

/**
 * Whether the cell can do something as a formula: it starts with "=", or with a sign or @ and calls a
 * function, starts a program or reads another sheet or file. What a text in quotes after the file's own
 * separator holds is a string to it. A "|" the file is written with starts a program only after a name:
 * behind the number -5 it starts none.
 */
function runs(cell, own) {
    const text = cell.replace(/^[\s\u200b]+/, "");
    const outside = text.replace(/"(?:[^"]|"")*(?:"|$)/g, (quoted, at) => (text.slice(0, at).endsWith(own) ? "0" : quoted)).replace(own.includes("|") ? /(?<![A-Za-z]\s*)\|/g : /$^/, ",");
    return text[0] === "=" || (/^[+\-@]/.test(text) && /[A-Za-z]\s*\(|[|![#]/.test(outside));
}

const SPLITS = [",", ";", "\t", "|", ",;", ",;\t|"];
const PROGRAMS = [{}, { blanks: true }, { keepsBreaks: false }];

/** The programs' ways to read a file into cells: a quote as cellsOf takes it, and as LibreOffice does. */
const READERS = [...PROGRAMS.map((program) => ({ name: JSON.stringify(program), read: (file, split) => cellsOf(file, split, program) })), { name: "LibreOffice", read: libreOfficeCells }];

/** The cells of a file that some program runs. */
const formulasIn = (file, own) => SPLITS.flatMap((split) => READERS.flatMap(({ name, read }) => read(file, split).filter((cell) => runs(cell, own)).map((cell) => JSON.stringify({ split, name, cell }))));

/** Every text of up to `length` of the characters. */
const textsOf = (characters, length) => (length === 0 ? [""] : textsOf(characters, length - 1).flatMap((t) => (t.length === length - 1 ? [t, ...characters.map((c) => t + c)] : [t])));

const CRITICAL = ["a", "=", "-", "F(1)", ",", ";", "\t", "\n", '"', " "];

test("the test's reader sees what a spreadsheet would run", () => {
    assert.deepEqual(cellsOf('1,"a,;"\r\n-2,F(1);x', ";"), ['1,"a,', "\r\n-2,F(1);x"]);
    for (const file of ["1,Meet;=2+3", "-5,2+F(1)", '1,"a,;"\r\n-2,F(1);x', '1,"a,;"\r\n"x;=1",2', 'x,"a\n=1"', "a;-1,5+F(1);z", "\t-5\t*F(1)"]) {
        assert.notDeepEqual(formulasIn(file, ","), [], file);
    }
    assert.deepEqual(formulasIn('-5,"2+F(1)",3\r\n-5%,x;-2+A1', ","), []);
});

const COLUMNS = [{ field: "n", type: "number" }, { field: "a", type: "text" }, { field: "b", type: "text" }];
const TEXTS_FIRST = [{ field: "a", type: "text" }, { field: "n", type: "number" }, { field: "b", type: "text" }];
const linesOf = (rows, definition, locale) => toCsv(rows, definition, locale).slice(1).split("\r\n").slice(1, -1);
const secondOf = (text, locale = "en-US") => cellsOf(linesOf([{ x: "x", text }], [{ field: "x", type: "text" }, { field: "text", type: "text" }], locale).join("\r\n"), csvSeparator(locale))[1];

test("no combination of separators, quotes and formulas gets through, also across cells and lines", () => {
    const texts = textsOf(CRITICAL, 2);
    for (const locale of ["en-US", "de-DE", "sv-SE", "he-IL"]) {
        const own = csvSeparator(locale);
        for (const n of [1, -5, null]) {
            for (const a of texts) {
                const rows = texts.flatMap((b) => [{ n, a, b }, { n: -2, a: "*F(1)", b }]);
                for (const definition of [COLUMNS, TEXTS_FIRST]) {
                    assert.deepEqual(formulasIn(toCsv(rows, definition, locale).slice(1), own), [], JSON.stringify({ locale, n, a }));
                }
            }
        }
    }
});

test("no text of three critical characters gets through, first in the line and after a cell", () => {
    for (const own of [",", ";"]) {
        for (const text of textsOf(CRITICAL, 3)) {
            const file = `${guardedLine([text, "x"], own)}\r\n${guardedLine(["x", text], own)}\r\n${guardedLine(["-2", "*F(1)"], own)}\r\n`;
            assert.deepEqual(formulasIn(file, own), [], JSON.stringify({ own, text, file }));
        }
    }
});

test("a text that ends with another program's separator does not take in the lines after it", () => {
    for (const own of [",", ";"]) {
        for (const text of textsOf(CRITICAL.filter((c) => c !== "\n"), 3)) {
            const file = `${guardedLine(["1", text], own)}\r\n${guardedLine([text, "x"], own)}\r\n2${own}y\r\n`;
            assert.deepEqual(SPLITS.flatMap((split) => [cellsOf, libreOfficeCells].flatMap((read) => read(file, split).filter((cell) => /[\r\n]/.test(cell)))), [], JSON.stringify({ own, text, file }));
        }
    }
});

test("the list of values: what gets a ', and what stays as it is", () => {
    for (const { text, written } of [...VALUES.atStart.marked, ...VALUES.inside.marked]) assert.equal(secondOf(text), written);
    for (const text of [...VALUES.atStart.kept, ...VALUES.inside.kept]) assert.equal(secondOf(text), text);
    // the same first in a line
    for (const { text, written } of [...VALUES.atStart.marked, ...VALUES.inside.marked]) assert.equal(cellsOf(guardedLine([text, "x"], ","), ",")[0], written);
    for (const text of [...VALUES.atStart.kept, ...VALUES.inside.kept]) assert.equal(cellsOf(guardedLine([text, "x"], ","), ",")[0], text);
    // an invisible filler before a call
    assert.equal(secondOf("\u3164-SUM(A1)"), "'\u3164-SUM(A1)");
    for (const { cells, written } of VALUES.lines) {
        const row = Object.fromEntries(cells.map((cell, i) => [`c${i}`, cell]));
        const [line] = toCsv([row], Object.keys(row).map((field) => ({ field, type: "text" })), "en-US").slice(1).split("\r\n").slice(1, 2);
        assert.deepEqual(cellsOf(line, ","), written);
    }
});

test("the first line: a title is guarded too, and none is an instruction to the program", () => {
    const first = (title) => toCsv([{ t: "x", n: 1 }], [{ field: "t", title }, { field: "n" }], "en-US").split("\r\n")[0];
    assert.equal(first("=1+1"), "\uFEFF'=1+1,n");
    assert.equal(first("sep=;"), "\uFEFF'sep=;,n");
    assert.equal(first("\u200bSEP=;"), "\uFEFF'\u200bSEP=;,n");
    assert.equal(first("ID"), "\uFEFFID,n");
});

test("the first cell of a line: its quotes do not protect it, as LibreOffice reads them as text", () => {
    // no separator of its own behind the closing quote: the quote ends nothing
    assert.deepEqual(libreOfficeCells('";=1;",x\r\n', ";"), ['"', "=1", '",x']);
    assert.deepEqual(libreOfficeCells('"a;=1";x\r\n"b\nc";2\r\n', ";"), ["a;=1", "x", "b\nc", "2"]);
    assert.equal(guardedLine(["Meet;=2+3", "x"], ","), "Meet;'=2+3,x");
    assert.equal(guardedLine(["a,b;=2+3", "x"], ","), `"a,b;'=2+3",x`);
    assert.equal(guardedFirstLine(["ID;=1;", "x"], ",", false), `"ID;'=1;'",x`);
});

test("a negative number first in a line: the texts after it are in quotes, the numbers are not", () => {
    const line = (n, a, b, locale = "en-US") => linesOf([{ n, a, b }], COLUMNS, locale)[0];
    assert.equal(line(-5, "2+A1", ""), '-5,"2+A1",');
    assert.equal(line(5, "2+A1", "x"), "5,2+A1,x");
    assert.equal(line(-5.5, "2+A1", "x", "de-DE"), '-5,5;"2+A1";"x"');
});

test("a number is written so that a program reads it as one, in every language", () => {
    const line = (locale) => linesOf([{ n: -1234.5, m: 1 }], [{ field: "n", type: "number" }, { field: "m", type: "number" }], locale)[0];
    // sv-SE has another minus sign, he-IL an invisible mark before it, ar-EG its own digits
    assert.deepEqual(["en-US", "de-DE", "sv-SE", "he-IL", "ar-EG"].map(line), ["-1234.5,1", "-1234,5;1", "-1234,5;1", "-1234.5,1", "-1234.5,1"]);
});

test("a file of one column stays one column: what holds a separator is in quotes", () => {
    assert.equal(toCsv([{ n: 1.5 }, { n: 2 }], [{ field: "n", type: "number" }], "de-DE"), '\uFEFFn\r\n"1,5"\r\n2\r\n');
    assert.equal(guardedLine(["a, b"], ";"), '"a, b"');
    assert.equal(guardedLine(["a, b", "c"], ";"), "a, b;c", "with a second column, the file holds its separator");
});

test("a number keeps its value: no rest of a sum, no small one as 0, no digit of a large one lost", () => {
    const numbers = [0.1 + 0.2, 1e-11, -4.5e-12, 9007199254740991, 1234567.891, 1 / 3];
    const written = linesOf(numbers.map((n) => ({ n, m: 1 })), [{ field: "n", type: "number" }, { field: "m" }], "en-US").map((line) => line.split(",")[0]);
    assert.deepEqual(written, ["0.3", "0.00000000001", "-0.0000000000045", "9007199254740991", "1234567.891", "0.333333333333333"]);
});

test("the only cell of a line gets no ' at its end and is one cell to every program", () => {
    assert.equal(guardedLine(["Regards,"], ";"), '"Regards,"');
    assert.equal(guardedLine(["Regards;"], ","), '"Regards;"');
    assert.equal(guardedLine(["Hello,\nRegards,"], ","), '"Hello,\nRegards,\'"', "with a line break it does");
    for (const own of [",", ";"]) {
        for (const text of textsOf(CRITICAL, 3)) {
            const line = guardedLine([text], own);
            const file = [line, "-2", guardedLine(["*F(1);x"], own), ""].join("\r\n");
            assert.deepEqual(formulasIn(file, own), [], JSON.stringify({ own, text, file }));
            // some programs end a line inside quotes: a text with a line break is several cells to them
            if (text.includes("\n")) continue;
            for (const split of SPLITS) {
                for (const { name, read } of READERS) {
                    assert.ok(read(line, split).length <= 1 && !read(file, split).some((cell) => /[\r\n]/.test(cell)), JSON.stringify({ own, split, name, text }));
                }
            }
        }
    }
});

test("without a column the file has no cells", () => {
    assert.equal(toCsv([], null, "en-US"), "\uFEFF\r\n");
    assert.equal(toCsv([], [{ field: "a" }], "de-DE"), "\uFEFF\r\n");
});

test("at the file's own separator quotes protect a text, and no ' changes it", () => {
    assert.equal(guardedLine(["a;=1", "x"], ";"), '"a;=1";x');
});

test("invisible characters that change the text direction are left out", () => {
    assert.equal(secondOf("a\u202eb\u200f"), "ab");
    assert.equal(toCsv([{ x: 1 }], [{ field: "x", title: "a\u202eb" }], "en-US").slice(1).split("\r\n")[0], "ab");
});

test("a long run of separators, quotes or blanks takes no time", () => {
    const n = 200_000;
    const start = performance.now();
    for (const text of ["\t".repeat(n), `${";".repeat(n)}x`, " ".repeat(n), '"'.repeat(n), `-1${" ".repeat(n)}x`, `a;-${"b".repeat(n)}`, ";-b".repeat(n / 3), "\n-b".repeat(n / 3)]) guardedLine([text, text], ",");
    // quadratic work takes minutes here
    assert.ok(performance.now() - start < 5000);
});
