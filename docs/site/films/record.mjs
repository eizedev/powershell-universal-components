// Records the films of the README from the apps in examples/, frame by frame, 1440 by 900 pixels.
//
// Before the first film: npm ci && npx playwright install chromium. Run all commands in the root of the repository.
//
// 1. Create an app on a PSU test instance for each file in examples/, with the file's name as its address, such as
//    /service-desk for service-desk.ps1. The apps must open without a sign-in.
// 2. Record, all films or the ones you name, in the light or the dark theme:
//
//      PSU_EXAMPLES_URL=https://psu.example.com node docs/site/films/record.mjs light [echarts gantt ...]
//
// 3. Make the animated WebP files in docs/assets/readme/ from the frames, and look at them before you commit them:
//
//      uv run --with pillow==13.0.0 docs/site/films/encode.py light [echarts gantt ...]
//
// 4. Make the videos of the documentation site from those files:
//
//      uv run --with pillow==13.0.0 --with av==19.1.0 docs/site/films/video.py [gantt ...]
//
//    Then check the poster, whose second stands in video.py, and the caption on the page.
//
// The frames land in test-results/films/, which Git ignores.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { Reader } from "./reader.mjs";
import { SCENES } from "./scenes.mjs";

const SIZE = { width: 1440, height: 900 };
/** The first frames after a page change still show the page before. */
const SETTLE = 150;

/** How long the last picture of a film stands, in milliseconds, when it says how to install the demo app. */
const READ_CARD = 6000;

/** The colours of the pages that show a command, per theme. */
const PAPER = {
    light: { page: "#f0f2f7", card: "#fff", text: "#1f2328", command: "#0550ae", parameter: "#57606a", variable: "#8250df" },
    dark: { page: "#121212", card: "#1e1e1e", text: "#d4d4d4", command: "#dcdcaa", parameter: "#9cdcfe", variable: "#4ec9b0" },
};

/** Splits a command into its words, each with the colour it gets. */
function colourWords(command) {
    const words = command.matchAll(/(?<command>\w+-(?:UD|PS)\w+)|(?<parameter>\s-[A-Za-z]+)|(?<variable>\$\w+)|(?<text>'[^']*'|[\s\S])/g);
    return [...words].map(({ groups }) => {
        const kind = Object.keys(groups).find((name) => groups[name] !== undefined);
        return { kind, text: groups[kind] };
    });
}

/** Shows an empty page with the card that commands stand in. */
async function showCard(page, content, theme) {
    const colour = PAPER[theme];
    await page.setContent(`<style>
        body { margin: 0; height: 100vh; display: grid; place-items: center; background: ${colour.page} }
        .card { box-sizing: border-box; width: 1240px; min-height: 190px; padding: 44px 48px; border-radius: 12px;
            background: ${colour.card}; color: ${colour.text}; box-shadow: 0 2px 12px #0003 }
        pre { margin: 0; font: 500 23px/1.9 ui-monospace, Menlo, monospace }
        .install { font: 27px/1.5 system-ui, sans-serif } .install pre { font-size: 29px; line-height: 1.6 }
        h1 { margin: 0 0 32px; font-size: 42px } p { margin: 32px 0 8px }
        .command { color: ${colour.command} } .parameter { color: ${colour.parameter} } .variable { color: ${colour.variable} }
        i { border-left: 2px solid; margin-left: 1px }
        </style>${content}`);
}

/** Shows an empty page and types the command into it. */
async function typeCommand(page, command, theme) {
    await showCard(page, '<div class="card"><pre><span id="typed"></span><i></i></pre></div>', theme);
    await page.waitForTimeout(700);
    for (const { kind, text } of colourWords(command)) {
        for (let at = 0; at < text.length; at += 2) {
            await page.evaluate(([name, piece, first]) => {
                const typed = document.querySelector("#typed");
                if (first) typed.append(Object.assign(document.createElement("span"), { className: name }));
                typed.lastChild.textContent += piece;
            }, [kind, text.slice(at, at + 2), at === 0]);
            await page.waitForTimeout(text.length > 1 ? 45 : 20);
        }
    }
    await page.waitForTimeout(1700);
}

/** The last picture of a film: how to get the module's demo app. */
async function showInstall(page, { module, command }, theme, recorder) {
    const code = (line) => `<pre>${colourWords(line).map(({ kind, text }) => `<span class="${kind}">${text}</span>`).join("")}</pre>`;
    await page.mouse.move(-20, -20);
    await recorder.leaveOut(() => showCard(page, "", theme));
    // the browser sends a picture only when the page changes, so the card comes once the recorder is on again
    await page.evaluate((html) => document.body.insertAdjacentHTML("beforeend", html), `<div class="card install">
        <h1>Try the demo app on your own server</h1>
        <p>1. Install it, in PowerShell as administrator. The module comes with it.<br>If PSU runs under your own account, leave out -Scope AllUsers; then you need no administrator.</p>
        ${code(`Install-PSResource -Scope AllUsers \`\n    -Name PowerShellUniversal.Component.${module}.Demo`)}
        <p>2. Create an app with this one line.</p>
        ${code(command)}
        </div>`);
    recorder.last = READ_CARD;
}

/** Collects the frames the browser sends while the recorder is on; the time it is off is cut out. */
class Recorder {
    constructor(folder) {
        this.folder = folder;
        this.frames = [];
        this.cuts = [];
        this.on = false;
        this.skipped = 0;
    }

    async start(page) {
        await page.screencast.start({
            size: SIZE,
            quality: 92,
            onFrame: ({ data, timestamp }) => {
                if (!this.on) return;
                const file = `${String(this.frames.length).padStart(5, "0")}.jpg`;
                writeFileSync(`${this.folder}/${file}`, data);
                this.frames.push({ file, time: timestamp - this.skipped });
            },
        });
        await page.screencast.showActions({ cursor: "pointer", duration: 50, style: { title: "display: none" } });
    }

    /** Runs what the film leaves out, such as the loading of the next page. */
    async leaveOut(work) {
        this.on = false;
        this.cuts.push(this.frames.length);
        const start = Date.now();
        await work();
        this.skipped += Date.now() - start - SETTLE;
        this.on = true;
    }

    save() {
        writeFileSync(`${this.folder}/frames.json`, JSON.stringify({ cuts: this.cuts, last: this.last, frames: this.frames }));
    }
}

/** Opens a page of the app and waits until it is drawn, in the wanted theme. */
async function open(page, address, ready) {
    await page.goto(address);
    await ready.waitFor();
    await page.waitForTimeout(3000);
}

/** Records one film into test-results/films/<name>-<theme>/. */
async function record(name, theme, base) {
    const scene = SCENES[name];
    const folder = `test-results/films/${name}-${theme}`;
    rmSync(folder, { recursive: true, force: true });
    mkdirSync(folder, { recursive: true });
    const browser = await chromium.launch();
    try {
        const page = await browser.newPage({ viewport: SIZE, colorScheme: theme });
        // the keys of a PC, also when this runs on a Mac
        await page.addInitScript(() => Object.defineProperty(navigator, "platform", { get: () => "Win32" }));
        page.setDefaultTimeout(12000);
        const app = `${base}/${scene.app}`;
        const first = page.locator(scene.ready).first();
        // PSU keeps the theme in the browser, so the switch is thrown before the film starts
        await open(page, `${app}/${scene.path}`, first);
        if (theme === "dark") {
            await page.locator("header input[type=checkbox]").first().click();
            await page.waitForTimeout(1500);
        }

        const reader = new Reader(page);
        const recorder = new Recorder(folder);
        await recorder.start(page);
        const cut = (path, ready) =>
            recorder.leaveOut(async () => {
                await open(page, `${app}/${path}`, ready);
                await page.mouse.move(reader.at.x, reader.at.y);
            });
        if (scene.command) {
            await page.mouse.move(-20, -20);
            recorder.on = true;
            await typeCommand(page, scene.command, theme);
            // the film goes on while the app draws itself
            await recorder.leaveOut(() => page.goto(`${app}/${scene.path}`));
        } else {
            await page.reload();
            recorder.on = true;
        }
        await first.waitFor();
        await page.mouse.move(reader.at.x, reader.at.y);
        await scene.play(reader, { page, cut, theme });
        await page.waitForTimeout(900);
        if (scene.demo) {
            await showInstall(page, scene.demo, theme, recorder);
            await page.waitForTimeout(500);
        }
        recorder.save();
        console.log(`${name} ${theme}: ${recorder.frames.length} frames, ${Math.round((recorder.frames.at(-1).time - recorder.frames[0].time) / 1000)} s`);
    } finally {
        await browser.close();
    }
}

const [theme, ...names] = process.argv.slice(2);
const base = process.env.PSU_EXAMPLES_URL?.replace(/\/$/, "");
const unknown = names.filter((name) => !SCENES[name]);
if (!base || !PAPER[theme] || unknown.length > 0) {
    console.error(`usage: PSU_EXAMPLES_URL=<address of the PSU instance> node docs/site/films/record.mjs light|dark [${Object.keys(SCENES).join("|")} ...]`);
    process.exit(1);
}
for (const name of names.length > 0 ? names : Object.keys(SCENES)) await record(name, theme, base);
