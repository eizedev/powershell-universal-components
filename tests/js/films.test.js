// The films on the docs pages (docs/assets/films/, made by docs/site/films/video.py) follow one pattern, and
// their files exist. The strict build checks neither. eizedev/pivotkit has the same checks (tests/docs-clips.test.js).
// - A page shows a film once per theme: examples.css hides the one that does not fit.
// - A film plays only when asked: controls, no autoplay (WCAG 2.2.2), and nothing loads before.
// - The caption says in words what the film shows (WCAG 1.2.1), and the video names it as its description.
// - The build leaves `poster` as it is, so it is relative to the page as served: on a page that is no index.md
//   it takes one "../" more than the <source>.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { root, sitePages } from "../../build/docs-files.js";

const docs = join(root, "docs");
const attr = (tag, name) => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];

/** Every <figure class="psu-film"> of the site: { page, figure, videos: [{ tag, source }] }. */
const films = sitePages().flatMap((page) =>
    [...readFileSync(join(docs, page), "utf8").matchAll(/<figure class="psu-film"[^>]*>([\s\S]*?)<\/figure>/g)].map(([, figure]) => ({
        page,
        figure,
        videos: [...figure.matchAll(/(<video\b[^>]*>)\s*(<source\b[^>]*>)/g)].map(([, tag, source]) => ({ tag, source })),
    })),
);

test("every film file is shown on a page, and every <video> is in a film", () => {
    const shown = films.flatMap(({ videos }) => videos.flatMap(({ tag, source }) => [attr(tag, "poster"), attr(source, "src")])).map((src) => basename(src));
    assert.deepEqual([...new Set(shown)].sort(), readdirSync(join(docs, "assets/films")).sort());
    const videos = sitePages().flatMap((page) => readFileSync(join(docs, page), "utf8").match(/<video\s/g) ?? []);
    assert.equal(videos.length, films.flatMap((film) => film.videos).length);
});

test("every film of the README has a video on the site, made from its present file", () => {
    // chart-*: small charts that move once, no films
    const recorded = readdirSync(join(docs, "assets/readme")).filter((file) => file.endsWith(".webp") && !file.startsWith("chart-"));
    assert.ok(recorded.includes("gantt-light.webp"), "known film missing");
    const stale = recorded.filter((file) => {
        const video = join(docs, "assets/films", file.replace(/webp$/, "webm"));
        const hash = createHash("sha256").update(readFileSync(join(docs, "assets/readme", file))).digest("hex");
        return !existsSync(video) || !readFileSync(video).includes(`sha256:${hash}`);
    });
    assert.deepEqual(stale, [], "run docs/site/films/video.py for these films, then check poster and caption");
});

for (const { page, figure, videos } of films) {
    test(`${page}: a film in both themes, played only when asked, with its caption`, () => {
        assert.deepEqual(videos.map(({ tag }) => attr(tag, "class")), ["only-light", "only-dark"]);
        const caption = /<figcaption id="([^"]+)">[^<]{40,}/.exec(figure)?.[1];
        assert.ok(caption, "a <figcaption> with an id says what the film shows");
        for (const { tag, source } of videos) {
            for (const flag of ["controls", "muted", "playsinline", 'preload="none"', 'width="1440"', 'height="900"']) assert.ok(tag.includes(` ${flag}`), `<video> has ${flag}`);
            assert.doesNotMatch(tag, /autoplay/);
            assert.ok(attr(tag, "aria-label"), "the video has a name");
            assert.equal(attr(tag, "aria-describedby"), caption);
            const theme = attr(tag, "class").replace("only-", "");
            const served = basename(page) === "index.md" ? dirname(page) : page.replace(/\.md$/, "");
            for (const [src, from, type] of [[attr(source, "src"), dirname(page), "webm"], [attr(tag, "poster"), served, "webp"]]) {
                assert.ok(src.endsWith(`-${theme}.${type}`), `${src} is the ${theme} .${type}`);
                assert.ok(existsSync(resolve(docs, from, src)), `${src} exists, seen from ${from}`);
            }
        }
    });
}
