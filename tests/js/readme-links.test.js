// build/check-readme-links.js: which links of a README it reads and how it checks them against a built
// site. The docs workflow runs it on the real site (.github/workflows/docs.yml). And: every screenshot of
// the root README links to its copy on that site.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { root } from "../../build/docs-files.js";
import { linkProblem, siteLinks, siteUrl } from "../../build/check-readme-links.js";

const SITE = "https://docs.example.org";

test("siteLinks reads Markdown and HTML links to the site, each once, and no other host", () => {
    const text = [
        `[a](${SITE}/pivot/) and [b](${SITE}/#requirements) and [a again](${SITE}/pivot/)`,
        `<a href="${SITE}/echarts/data/#tables">c</a> and [root](${SITE})`,
        `[other](https://docs.example.org.evil/x) [plain](https://example.org/)`,
    ].join("\n");
    assert.deepEqual(siteLinks(text, SITE), [`${SITE}/pivot/`, `${SITE}/#requirements`, `${SITE}/echarts/data/#tables`, `${SITE}`]);
});

test("linkProblem finds a missing page and a missing anchor in a built site", (t) => {
    const dir = mkdtempSync(join(tmpdir(), "readme-links-"));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    mkdirSync(join(dir, "pivot"));
    writeFileSync(join(dir, "index.html"), '<h2 id="requirements">Requirements</h2>');
    writeFileSync(join(dir, "pivot/index.html"), "<h1>Pivot</h1>");
    assert.equal(linkProblem(`${SITE}/#requirements`, SITE, dir), null);
    assert.equal(linkProblem(SITE, SITE, dir), null);
    assert.equal(linkProblem(`${SITE}/pivot/`, SITE, dir), null);
    assert.equal(linkProblem(`${SITE}/pivot/#views`, SITE, dir), `no anchor for ${SITE}/pivot/#views`);
    assert.equal(linkProblem(`${SITE}/echarts/`, SITE, dir), `no page for ${SITE}/echarts/`);
});

test("siteUrl is the site_url of zensical.toml without its trailing slash", () => {
    assert.match(siteUrl(), /^https:\/\/[^/]+$/);
});

// GitHub links a plain image to its file, but not a <picture>: without a link of its own nobody can enlarge
// it on a phone. The link leads to the documentation site and not to the file on github.com, which the
// GitHub app opens in its own viewer. The site has docs/assets/ as assets/ and assets/ as assets/images/.
function pictureLinks(text) {
    const pictures = text.matchAll(/(?:<a\s[^>]*href="([^"]*)"[^>]*>\s*)?<picture>([\s\S]*?)<\/picture>/g);
    return [...pictures]
        .map(([, href = "", picture]) => ({ href, src: /<img\s[^>]*?\bsrc="([^"]+)"/.exec(picture)?.[1] ?? "" }))
        .filter(({ src }) => /\.(png|webp)$/.test(src));
}

const siteCopy = (src) => `${siteUrl()}/${src.startsWith("docs/") ? src.slice("docs/".length) : src.replace("assets/", "assets/images/")}`;

test("pictureLinks finds a screenshot with or without a link, wherever src stands in the <img>", () => {
    const picture = '<picture><source srcset="d.png"><img width="100%" alt="a" src="assets/a.png"></picture>';
    assert.deepEqual(pictureLinks(`${picture}\n<a href="x">${picture}</a>\n<picture><img src="logo.svg"></picture>`), [
        { href: "", src: "assets/a.png" },
        { href: "x", src: "assets/a.png" },
    ]);
});

test("every screenshot in the README links to its copy on the site", () => {
    const found = pictureLinks(readFileSync(join(root, "README.md"), "utf8"));
    assert.ok(found.length > 0, "no screenshot found in README.md");
    for (const { href, src } of found) {
        assert.equal(href, siteCopy(src), `README.md: put <a href="${siteCopy(src)}"> around the <picture> of ${src}`);
    }
});
