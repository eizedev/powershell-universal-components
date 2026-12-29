// Reads the codes in a picture (PNG), like a scanner that does not guess the character set.
import { readFileSync } from "node:fs";
import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";

const wasm = readFileSync(new URL("../../node_modules/zxing-wasm/dist/reader/zxing_reader.wasm", import.meta.url));
prepareZXingModule({ overrides: { wasmBinary: wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength) } });

/** @param {Buffer} png @returns {Promise<string[]>} the text of each code */
export const readCodes = async (png) => (await readBarcodes(new Blob([png]), { tryHarder: true, textMode: "Plain", characterSet: "ISO8859_1" })).map((code) => code.text.replaceAll("\x1d", ""));
