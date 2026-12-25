// The media module's own logic: which addresses it loads, how a value rolls, the carousel's options and the
// texts of its controls. Run: node --test tests/js/
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createRequire, registerHooks } from "node:module";

// carouselOptions.js names Swiper's parts, which are installed in the module only: names are enough here
const swiper = createRequire(fileURLToPath(import.meta.url));
try {
    swiper.resolve("swiper/modules");
} catch {
    registerHooks({
        resolve: (name, context, next) => (name === "swiper/modules" ? { url: "stub:swiper", shortCircuit: true } : next(name, context)),
        load: (url, context, next) => (url === "stub:swiper"
            ? { format: "module", shortCircuit: true, source: ["A11y", "EffectCards", "EffectCoverflow", "EffectFade", "EffectFlip", "FreeMode", "Mousewheel", "Thumbs"].map((n) => `export const ${n} = "${n}";`).join("\n") }
            : next(url, context))
    });
}
const components = "../../modules/PowerShellUniversal.Component.Media/Components";
const { filmSource, mediaSource } = await import(`${components}/sources.js`);
const { lengthOf, numberParts, trendOf } = await import(`${components}/numberParts.js`);
const { autoPlayDelay, carouselOptions, slideIndex } = await import(`${components}/carouselOptions.js`);
const { LABEL_KEYS, fill, labelsOf } = await import(`${components}/labels.js`);
const { downloadWith, fileName, lightboxLabels } = await import(`${components}/lightboxOptions.js`);
const { readSize } = await import(`${components}/imageSize.js`);

const BASE = "https://psu.example.com/app/page";
const FILM = "data:video/mp4;base64,AAAA";

test("a picture may come from any web address, and never from a script address", () => {
    for (const good of ["/assets/a.jpg", "a.jpg", "https://cdn.example.net/a.jpg", "data:image/svg+xml;base64,AAAA", FILM, "data:text/vtt;base64,AAAA"]) assert.equal(mediaSource(good, undefined, BASE), good);
    for (const bad of ["javascript:alert(1)", " java\tscript:alert(1)", "data:text/html,<script>alert(1)</script>", "vbscript:x", "file:///etc/passwd", "blob:https://psu.example.com/1", "", "  ", null, undefined, 5, "https://"]) assert.equal(mediaSource(bad, undefined, BASE), null, String(bad));
});

test("an address with a line break or a tab is none", () => {
    for (const bad of ["/a.png\nhttps://other.example/b.png", "https://cdn.example.net/a.png\r\n/b.png", "/a\t.png"]) {
        assert.equal(mediaSource(bad, undefined, BASE), null);
        assert.equal(mediaSource(bad, ["https://cdn.example.net/"], BASE), null);
    }
    // base64 text often has them
    const picture = "data:image/png;base64,AAAA\nBBBB";
    assert.equal(mediaSource(picture, [], BASE), picture);
});

test("a film in the text itself is loaded without -AllowedUrl only, and is no picture", () => {
    assert.equal(filmSource(FILM, undefined, BASE), FILM);
    for (const film of [FILM, FILM.replace("video/mp4", "VIDEO/quicktime"), FILM.replace("video/mp4", "video/x-mpegurl")]) {
        assert.equal(filmSource(film, [], BASE), null, film);
        assert.equal(mediaSource(film, [], BASE), null, film);
    }
    for (const type of ["image/png", "text/vtt"]) assert.equal(filmSource(FILM.replace("video/mp4", type), undefined, BASE), null, type);
    assert.equal(filmSource("/assets/a.mp4", [], BASE), "/assets/a.mp4");
});

test("-AllowedUrl leaves the app's own server and what it names", () => {
    const allowed = ["https://cdn.example.net/photos"];
    for (const good of ["/assets/a.jpg", "https://cdn.example.net/photos/a.jpg", "data:image/png;base64,AAAA"]) assert.equal(mediaSource(good, allowed, BASE), good);
    for (const bad of ["https://cdn.example.net/other/a.jpg", "https://cdn.example.net.evil.example/photos/a.jpg", "//evil.example/a.jpg", "https://cdn.example.net/photos/%2e%2e/a.jpg", "javascript:alert(1)"]) assert.equal(mediaSource(bad, allowed, BASE), null, bad);
});

test("a blocked address is named once in the console, for the app's author", (t) => {
    const warn = t.mock.method(console, "warn", () => {});
    for (let i = 0; i < 2; i++) mediaSource("https://other.example/once.jpg", ["https://cdn.example.net/"], BASE);
    assert.equal(warn.mock.callCount(), 1);
    assert.match(warn.mock.calls[0].arguments[0], /other\.example\/once\.jpg:.*-AllowedUrl/);
    mediaSource("https://user:secret@other.example/b.jpg?token=secret", [], BASE);
    mediaSource("data:text/html,secret", [], BASE);
    assert.equal(warn.mock.callCount(), 3);
    for (const { arguments: [text] } of warn.mock.calls) assert.doesNotMatch(text, /secret/);
});

test("a number rolls with the options of its format, everything else is a text", () => {
    const shown = (value, format, locale = "en-US") => {
        const parts = numberParts(value, format, locale);
        return parts.text ?? new Intl.NumberFormat(locale, parts.options).format(parts.value);
    };
    assert.equal(shown(1234.567), "1,234.57");
    assert.equal(shown("128"), "128");
    assert.equal(shown(0.9997, "percent:2"), "99.97%");
    assert.equal(shown(42, "percent100:0"), "42%");
    assert.equal(shown(1200, "currency:EUR", "de-DE"), "1.200,00\u00a0€");
    assert.match(shown(1649267441664, "bytes"), /^1\.5/);
    assert.equal(shown("n/a"), "n/a");
    for (const nothing of [null, undefined, ""]) assert.equal(shown(nothing), "–");
    // a currency nobody knows falls back to a text and does not break the page
    assert.doesNotThrow(() => shown(5, "currency:NOPE"));
});

test("a change is good or bad news by its direction and -LowerIsBetter", () => {
    assert.deepEqual(trendOf(5, false), { direction: "up", tone: "good" });
    assert.deepEqual(trendOf(5, true), { direction: "up", tone: "bad" });
    assert.deepEqual(trendOf("-2", true), { direction: "down", tone: "good" });
    for (const none of [0, null, "x"]) assert.deepEqual(trendOf(none, false), { direction: "same", tone: "neutral" });
});

test("an empty -AllowedUrl leaves the app's own server only", () => {
    assert.equal(mediaSource("https://cdn.example.com/a.jpg", [], BASE), null);
    assert.equal(mediaSource("/assets/a.jpg", [], BASE), "/assets/a.jpg");
});

test("a date is written in the reader's language", () => {
    assert.deepEqual(numberParts("2026-12-24T10:15:00", "date", "en-US"), { text: "Dec 24, 2026" });
    assert.equal(numberParts("2026-12-24T10:15:00", "time", "de-DE").text, "10:15");
});

test("a carousel changes by itself only when asked to, and never for readers who want less motion", () => {
    const view = { reduced: false, gap: 16 };
    assert.deepEqual([autoPlayDelay(undefined, false), autoPlayDelay(4, false), autoPlayDelay(4, true)], [0, 4000, 0]);
    assert.equal(carouselOptions({ carouselType: "slides" }, { ...view, reduced: true }).speed, 0);
    // rewind and not loop: loop moves elements React owns
    for (const type of ["slides", "cards", "coverflow", "stack", "thumbnails"]) assert.equal(carouselOptions({ carouselType: type, loop: true }, view).loop, undefined);
});

test("the first slide is one that exists", () => {
    assert.deepEqual([slideIndex(2, 5), slideIndex(9, 5), slideIndex(-1, 5), slideIndex("1", 5), slideIndex(undefined, 5), slideIndex(3, 0)], [2, 4, 0, 1, 0, 0]);
});

test("the texts are English and German, complete in both, and -Labels replaces them in any case", () => {
    const english = labelsOf("en-US");
    const german = labelsOf("de-DE");
    assert.deepEqual(Object.keys(german), [...LABEL_KEYS]);
    // the placeholders of a text are the same in both languages
    for (const key of LABEL_KEYS) assert.deepEqual(german[key].match(/\{\w+\}/g), english[key].match(/\{\w+\}/g), key);
    assert.equal(labelsOf("fr-FR").next, english.next);
    assert.equal(labelsOf("en-US", { goto: "Jump to {number}", unknown: "x" }).goTo, "Jump to {number}");
    assert.equal(fill("{number} of {count}", { number: 2, count: 5 }), "2 of 5");
});

test("the lightbox's position keeps the placeholders it fills in itself", () => {
    assert.equal(lightboxLabels(labelsOf("de-DE"))["{index} of {total}"], "{index} von {total}");
});

test("a downloaded picture keeps the name of its file, and one inside the page gets its title", () => {
    assert.equal(fileName({ source: "https://psu.example.com/assets/Rack%201.jpg?v=2", title: "Rack" }, BASE), "Rack 1.jpg");
    assert.equal(fileName({ source: "data:image/svg+xml;base64,AA==", title: "Berlin" }, BASE), "Berlin.svg");
    assert.equal(fileName({ source: "https://psu.example.com/", title: undefined }, BASE), "image.png");
    // a name of the data never makes a program of a picture
    assert.equal(fileName({ source: "data:image/exe;base64,AA==", title: "Invoice" }, BASE), "Invoice.exe.png");
    assert.equal(fileName({ source: "https://psu.example.com/a/setup.exe" }, BASE), "setup.exe.png");
    assert.equal(fileName({ source: "https://psu.example.com/picture/5" }, BASE), "5.png");
    // passes the address check, as the page's address completes it
    for (const odd of ["https:", "https:?", "http:"]) assert.match(fileName({ source: odd, title: "Rack" }, BASE), /\.png$/);
    assert.equal(fileName({ source: "/a/100%.jpg" }, BASE), "100%.jpg");
});

test("an effect holds for one wide slide only, and -Duration not for less motion", () => {
    const view = { reduced: false, gap: 16 };
    assert.equal(carouselOptions({ effect: "fade" }, view).effect, "fade");
    assert.equal(carouselOptions({ carouselType: "coverflow", effect: "fade" }, view).effect, "coverflow");
    assert.equal(carouselOptions({ carouselType: "cards", effect: "fade" }, view).effect, undefined);
    assert.equal(carouselOptions({ duration: 900 }, view).speed, 900);
    assert.equal(carouselOptions({ duration: 900 }, { ...view, reduced: true }).speed, 0);
});

test("a number that is no date is shown as it is", () => {
    for (const format of ["date", "datetime", "time"]) for (const value of [638000000000000000, 1e300, "soon"]) assert.deepEqual(numberParts(value, format, "en-US"), { text: String(value) });
});

test("lengthOf counts what a number shows, and leaves out what can wrap", () => {
    assert.equal(lengthOf({ value: 1234567890.12, format: "currency:EUR" }, "en-US"), "€1,234,567,890.12".length);
    assert.equal(lengthOf({ value: 7, prefix: "~", suffix: " kW" }, "en-US"), 5);
    assert.equal(lengthOf({ value: "Healthy" }, "en-US"), undefined);
});

test("a subtitle begins high enough above the controls, a longer one higher", async () => {
    const { lineAbove } = await import("../../modules/PowerShellUniversal.Component.Media/Components/subtitles.js");
    assert.equal(lineAbove(480, 853, "one"), -4);
    assert.equal(lineAbove(480, 853, "one\ntwo"), -5);
    // on a phone a line is lower, so it takes more of them
    assert.equal(lineAbove(220, 391, "one"), -7);
    assert.equal(lineAbove(220, 391, "a long sentence that a phone breaks into two lines, and even more so when it goes on"), -8);
});

test("a size of the stylesheet counts in pixels only", async () => {
    const { pixels } = await import("../../modules/PowerShellUniversal.Component.Media/Components/pixels.js");
    assert.equal(pixels(" 12px"), 12);
    assert.equal(pixels("1.5px"), 1.5);
    assert.equal(pixels("1rem"), undefined);
    assert.equal(pixels(""), undefined);
});

test("a download is saved under the picture's name and without its type, and a refusal calls failed", async (t) => {
    const saved = [];
    const failed = [];
    const slide = { src: "/a.png", fileName: "rack.png" };
    const download = () => downloadWith((s) => failed.push(s))({ slide, saveAs: (blob, name) => saved.push([blob.type, name]) });
    const answers = [new Response("x", { headers: { "content-type": "text/html" } }), new Response("no", { status: 404 })];
    t.mock.method(globalThis, "fetch", async () => answers.shift() ?? Promise.reject(new TypeError("refused")));
    for (let i = 0; i < 3; i++) await download();
    assert.deepEqual(saved, [["application/octet-stream", "rack.png"]]);
    assert.deepEqual(failed, [slide, slide]);
});

test("a slow picture stands in the common shape until its size is there", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const images = [];
    globalThis.Image = class { constructor() { images.push(this); } };
    t.after(() => { delete globalThis.Image; });
    const found = [];
    for (const source of ["quick", "slow", "broken"]) readSize(source, (size) => found.push([source, size.width, size.height]));
    const [quick, slow, broken] = images;
    Object.assign(quick, { naturalWidth: 30, naturalHeight: 40 }).onload();
    broken.onerror();
    t.mock.timers.tick(60000);
    assert.deepEqual(found, [["quick", 30, 40], ["broken", 4, 3], ["slow", 4, 3]]);
    Object.assign(slow, { naturalWidth: 90, naturalHeight: 160 }).onload();
    assert.deepEqual(found.at(-1), ["slow", 90, 160]);
});

test("a format with more decimals than a browser takes still shows the number", () => {
    for (const format of ["number:101", "percent:101", "percent100:200"]) assert.match(numberParts(1.5, format, "en-US").text ?? "1", /1/);
});
