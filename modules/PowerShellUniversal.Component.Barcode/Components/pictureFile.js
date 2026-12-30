import { download, safeFileName } from "../../../shared/js/download.js";

/*
 * The code as a file. It is the picture on the page, with its colours and its logo written into it, so it
 * looks the same in another program.
 */

/** A PNG is at least this wide, in pixels: sharp on a printed label. */
const PNG_WIDTH = 1200;

const asDataUrl = (blob) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
});

/** A picture, or a file whose type the server does not know. */
export const isPictureType = (type) => !type || /^(image\/|application\/octet-stream)/i.test(type);

/** A file does not reach the app's server later, so it carries the logo itself. */
async function embed(image) {
    const address = image.getAttribute("href");
    if (address.startsWith("data:")) return;
    const answer = await fetch(address);
    if (!answer.ok) throw new Error(`The logo could not be loaded (${answer.status}).`);
    const picture = await answer.blob();
    // a sign-in page or data at that address would go into the file, and with it to whoever gets the file
    if (!isPictureType(picture.type)) throw new Error(`The logo's address does not answer with a picture (${picture.type}).`);
    image.setAttribute("href", await asDataUrl(picture));
}

/** @param {SVGSVGElement} svg the picture on the page */
export async function svgText(svg) {
    const copy = svg.cloneNode(true);
    const [, , width, height] = svg.getAttribute("viewBox").split(" ");
    for (const name of ["class", "style", "role", "aria-label", "aria-hidden", "focusable"]) copy.removeAttribute(name);
    copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    copy.setAttribute("width", width);
    copy.setAttribute("height", height);
    // the page's stylesheet does not come along
    copy.setAttribute("color", getComputedStyle(svg).color);
    for (const [index, rect] of [...svg.querySelectorAll("rect")].entries()) {
        const twin = copy.querySelectorAll("rect")[index];
        twin.setAttribute("fill", getComputedStyle(rect).fill);
        twin.removeAttribute("class");
    }
    for (const image of copy.querySelectorAll("image")) await embed(image);
    return new XMLSerializer().serializeToString(copy);
}

async function pngBlob(svg) {
    const [, , width, height] = svg.getAttribute("viewBox").split(" ").map(Number);
    // a whole number of pixels per unit keeps the edges sharp
    const scale = Math.ceil(PNG_WIDTH / width);
    const picture = new Image();
    picture.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(await svgText(svg))}`;
    await picture.decode();
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    canvas.getContext("2d").drawImage(picture, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => { canvas.toBlob(resolve, "image/png"); });
    if (!blob) throw new Error("The browser made no picture.");
    return blob;
}

/**
 * @param {SVGSVGElement} svg the picture on the page
 * @param {"png" | "svg"} format
 * @param {string} [name] -ExportFileName
 */
export async function savePicture(svg, format, name) {
    const data = format === "png" ? await pngBlob(svg) : await svgText(svg);
    download(`${safeFileName(name, "barcode")}.${format}`, data, "image/svg+xml;charset=utf-8");
}
