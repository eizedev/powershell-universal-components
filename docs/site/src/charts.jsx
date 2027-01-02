/*
 * Live examples on the documentation site (Zensical). Every <div class="psu-example" data-example="id">
 * in a page gets the chart that the module's own React component draws in PSU, with the props that
 * New-UDEChart returned for that example (Build-Site.ps1 writes them to examples.json next to this
 * script). Events that would run a script block on the server show their $EventData instead.
 *
 * PSU switches light and dark with <html data-theme>; Zensical with data-md-color-scheme on <body>
 * ("slate" is dark). The script mirrors the one onto the other, so the component follows the site's
 * palette toggle exactly as it follows PSU's.
 *
 * The pivot report and its placeholder are drawn into a shadow root of the placeholder element, with
 * their stylesheets inside it. The page's typography (Zensical's .md-typeset rules for h2, lists,
 * details, tables and code, and the design's dot before every h2) would otherwise style the report's
 * own headings, field list and admin panel, which PSU's pages leave alone. Perspective's viewer has a
 * shadow root of its own; ECharts draws on a canvas.
 *
 * Perspective's themes and the stylesheets of the event calendar, the survey form, the Gantt chart, the media module, the tour, the barcode and the command palette go into the page, as
 * in PSU (perspective.js, eventcalendar.js, survey.js, gantt.js, media.js, tour.jsx, barcode.js and commandpalette.js say why), inside the example's own placeholder: the site's instant navigation
 * removes the <style> elements a script added to <head>, and a chunk, loaded once, would not add them again.
 */
import React, { useCallback, useState } from "react";
import { createRoot } from "react-dom/client";
import EChart from "../../../modules/PowerShellUniversal.Component.ECharts/Components/EChart.jsx";

const EVENTS = {
    onClick: "-OnClick", onSelect: "-OnSelect", onZoom: "-OnZoom", onLegendChange: "-OnLegendChange",
    onViewChange: "-OnViewChange", onCellClick: "-OnCellClick", onSaveTemplate: "-OnSaveTemplate", onDeleteTemplate: "-OnDeleteTemplate", onPublishTemplate: "-OnPublishTemplate",
    onEventClick: "-OnEventClick", onTaskClick: "-OnTaskClick", onLinkChange: "-OnLinkChange", onChange: "-OnChange", onCreate: "-OnCreate", onDelete: "-OnDelete", onAction: "-OnAction",
    onPlay: "-OnPlay", onPause: "-OnPause", onEnd: "-OnEnd",
    onValidateStep: "-OnValidateStep", onStepChange: "-OnStepChange", onFinish: "-OnFinish"
};
// where this script was loaded from: examples.json and the lazy chunks lie next to it
const base = new URL(".", document.currentScript ? document.currentScript.src : window.location.href).href;
// webpack loads lazy chunks (Perspective, pivot, event calendar, survey form, Gantt chart, media, tour, barcode, command palette) from the same folder
// eslint-disable-next-line no-undef
__webpack_public_path__ = base;

let examples = null;
function loadExamples() {
    if (!examples) {
        examples = fetch(new URL("examples.json", base)).then((r) => {
            if (!r.ok) {
                throw new Error(`examples.json: HTTP ${r.status}`);
            }
            return r.json();
        });
        // a failed fetch is not kept: the next example tries again
        examples.catch(() => (examples = null));
    }
    return examples;
}

function syncTheme() {
    const scheme = document.body ? document.body.getAttribute("data-md-color-scheme") : null;
    document.documentElement.setAttribute("data-theme", scheme === "slate" ? "dark" : "light");
    // the film of the other theme is hidden now (examples.css): it stops, too
    for (const film of document.querySelectorAll(`.psu-film .only-${scheme === "slate" ? "light" : "dark"}`)) film.pause();
}

// Safari and Edge on an iPhone keep to preload="none" after the first press on play, too: the film asks for no data
// until the reader pauses it and plays it again. Loading it anew starts it at once. A change of preload alone is not
// enough, the time then runs over a still picture. Neither the simulator nor WebKit on a Mac shows this.
// It runs in every browser: the others only start the load a second time.
function loadOnPlay({ target: film }) {
    if (film.preload !== "none" || !film.closest(".psu-film")) return;
    film.preload = "auto";
    film.load();
    // the reader may pause it before it has loaded
    film.play().catch(() => {});
}

// a note right below the example: the $EventData an event would send to PowerShell, or where a link goes
function showNote(el, ...content) {
    let panel = el.nextElementSibling && el.nextElementSibling.classList.contains("psu-event") ? el.nextElementSibling : null;
    if (!panel) {
        panel = document.createElement("div");
        panel.className = "psu-event";
        panel.setAttribute("role", "status");
        el.after(panel);
    }
    const close = document.createElement("button");
    close.type = "button";
    close.className = "psu-event-close";
    close.setAttribute("aria-label", "Close");
    close.textContent = "\u00d7";
    close.addEventListener("click", () => panel.remove());
    panel.replaceChildren(close, ...content);
}

function showEvent(el, name, data) {
    const title = document.createElement("strong");
    title.textContent = name;
    const pre = document.createElement("pre");
    pre.textContent = JSON.stringify(data, null, 2);
    showNote(el, title, " would run on the server with $EventData:", pre);
}

// a link to a page of the app (New-UDEventCalendarLink -Url '/ops/...') has no page on this site: say
// where it goes instead of opening a 404
function noteAppLinks(el) {
    el.addEventListener("click", (event) => {
        const link = event.composedPath().find((n) => n instanceof HTMLAnchorElement && n.getAttribute("href")?.startsWith("/"));
        if (!link) {
            return;
        }
        event.preventDefault();
        noteAddress(el, link.getAttribute("href"));
    });
}

function noteAddress(el, address) {
    const code = document.createElement("code");
    code.textContent = address;
    showNote(el, "In your app this link opens ", code, ".");
}

// the site is in English, so its examples are too, whatever the reader's browser speaks; -Locale wins.
// Perspective has no -Locale yet, so its numbers and dates still follow the browser
const SITE_LOCALE = "en-GB";

function withEvents(source, el) {
    const props = { ...source, locale: source.locale || SITE_LOCALE };
    for (const [key, name] of Object.entries(EVENTS)) {
        if (props[key] === "__event__") {
            props[key] = (data) => showEvent(el, name, data);
        }
    }
    // -TemplateStore: no server here, so the store holds nothing yet
    if (props.onListTemplates) props.onListTemplates = async () => [{ templates: "[]", failed: false }];
    return props;
}

function propsOf(example, el, { listScripts, standIns, renderer }) {
    const show = { event: (name, data) => showEvent(el, name, data), link: (address) => noteAddress(el, address) };
    const props = withEvents({ ...example.props, ...listScripts?.(example.props, example.answers), ...standIns?.(example.props, example.answers, show) }, el);
    // an example of the tour module holds several components, each with its own events
    if (example.component === "tour") props.onEvent = (name, data) => showEvent(el, name, data);
    return renderer ? { ...props, render: renderer((part) => withEvents(part, el)) } : props;
}

// as PSU's withComponentFeatures (read in universal-dashboard 1.1.2, index.js and dist/index.js):
// setState merges into the component's state, which comes back as its props, so a page shows what a
// key the component sets does to it.
// PSU merges into a copy of the state from its render; a functional update here, same result per call
function WithState({ Component, props }) {
    const [state, setStateOf] = useState(props);
    const setState = useCallback((part) => setStateOf((s) => ({ ...s, ...part })), []);
    return <Component {...state} setState={setState} />;
}

const roots = new Map();

// the components each example type draws, loaded on demand; all but ECharts come with their stylesheets
// as text
const media = (type) => async () => {
    const m = await import(/* webpackChunkName: "media" */ "./media.js");
    return { Component: m.components[type], pageStyles: m.pageStyles, renderer: m.mediaRender };
};
const COMPONENTS = {
    ...Object.fromEntries(["ud-carousel", "ud-gallery", "ud-image-compare", "ud-number", "ud-number-group", "ud-media-video"].map((type) => [type, media(type)])),
    echarts: async () => ({ Component: EChart }),
    perspective: async () => {
        const m = await import(/* webpackChunkName: "perspective" */ "./perspective.js");
        return { Component: m.default, pageStyles: m.pageStyles };
    },
    eventcalendar: async () => {
        const m = await import(/* webpackChunkName: "eventcalendar" */ "./eventcalendar.js");
        return { Component: m.default, pageStyles: m.pageStyles };
    },
    survey: async () => {
        const m = await import(/* webpackChunkName: "survey" */ "./survey.js");
        return { Component: m.default, pageStyles: m.pageStyles, listScripts: m.listScripts };
    },
    gantt: async () => {
        const m = await import(/* webpackChunkName: "gantt" */ "./gantt.js");
        return { Component: m.default, pageStyles: m.pageStyles };
    },
    tour: async () => {
        const m = await import(/* webpackChunkName: "tour" */ "./tour.jsx");
        return { Component: m.default, pageStyles: m.pageStyles };
    },
    barcode: async () => {
        const m = await import(/* webpackChunkName: "barcode" */ "./barcode.js");
        return { Component: m.default, pageStyles: m.pageStyles };
    },
    commandpalette: async () => {
        const m = await import(/* webpackChunkName: "commandpalette" */ "./commandpalette.js");
        return { Component: m.default, pageStyles: m.pageStyles, standIns: m.standIns };
    },
    pivot: async () => {
        const m = await import(/* webpackChunkName: "pivot" */ "./pivot.js");
        return { Component: m.default, styles: m.styles };
    },
    "pivot-placeholder": async () => {
        const m = await import(/* webpackChunkName: "pivot" */ "./pivot.js");
        return { Component: m.Placeholder, styles: m.styles };
    }
};

// what differs from PSU inside the shadow root: Zensical's root font size is 20 px, PSU's 16 px, and the
// module's admin panel sizes its text in rem
const SITE_STYLES = ".ud-pivot-admin, .ud-pivot-admin h3 { font-size: 0.7rem; }";

// a shadow root with the component's stylesheets and one element to render into
function isolatedContainer(el, styles) {
    const shadow = el.shadowRoot || el.attachShadow({ mode: "open" });
    for (const css of [...styles, SITE_STYLES]) {
        const style = document.createElement("style");
        style.textContent = css;
        shadow.append(style);
    }
    const container = document.createElement("div");
    shadow.append(container);
    return container;
}

// one <style> per stylesheet for the whole page, in the first placeholder that needs it; a page switch
// removes it with its placeholder, and the next page's first example of that kind takes it in again
const pageSheets = new Map();
function pageContainer(el, styles) {
    for (const css of styles) {
        let style = pageSheets.get(css);
        if (!style) {
            style = document.createElement("style");
            style.textContent = css;
            pageSheets.set(css, style);
        }
        if (!style.isConnected) {
            el.append(style);
        }
    }
    const container = document.createElement("div");
    el.append(container);
    return container;
}

// a reader takes a live example for one more screenshot: a label above it says that it runs, and
// examples.css frames the two together
const LIVE = "Live example: the real component, running in your browser. Try it.";
function labelLive(el) {
    if (el.previousElementSibling?.classList.contains("psu-example-label")) {
        return;
    }
    const label = document.createElement("p");
    label.className = "psu-example-label";
    label.textContent = LIVE;
    el.before(label);
}

// a link to a heading (/try/#pivot) lands there before the examples above it are drawn, and each one that grows
// pushes the heading down: keep it in place until all are drawn or the reader scrolls, clicks or types. The address
// is read once, as the site changes it to the heading in view while the page moves
const SETTLED = 2000;
let linkedHeading = null;
let settling = null;
function alignLinkedHeading() {
    if (!linkedHeading?.isConnected) return false;
    linkedHeading.scrollIntoView({ behavior: "instant" });
    return true;
}
const pageSize = new ResizeObserver(() => {
    alignLinkedHeading();
    if (settling) releaseWhenSettled();
});

// the components are there: the last ones may still grow, so the page has to keep its size for a moment
function releaseWhenSettled() {
    clearTimeout(settling);
    settling = setTimeout(releaseLinkedHeading, SETTLED);
}

function releaseLinkedHeading() {
    linkedHeading = null;
    clearTimeout(settling);
    settling = null;
    pageSize.disconnect();
}

function holdLinkedHeading() {
    releaseLinkedHeading();
    // compared as the address writes it, as a hand-written one such as #100% cannot be decoded
    linkedHeading = [...document.querySelectorAll("[id]")].find((e) => `#${encodeURIComponent(e.id)}` === window.location.hash);
    if (linkedHeading) pageSize.observe(document.body);
}

// the Gantt chart moves the focus to the selected task, and the browser scrolls the page there. No reader
// clicked, so the page and the focus stay where they were
function keepPlace(el) {
    const { scrollX, scrollY } = window;
    const focused = document.activeElement;
    const stop = new AbortController();
    el.addEventListener("focusin", ({ target }) => {
        stop.abort();
        requestAnimationFrame(() => {
            target.blur();
            focused?.focus({ preventScroll: true });
            if (!alignLinkedHeading()) window.scrollTo({ left: scrollX, top: scrollY, behavior: "instant" });
        });
    }, { signal: stop.signal });
    // the chart takes the focus at once; from then on, or from the reader's own click or key, it is theirs
    setTimeout(() => stop.abort(), SETTLED);
    for (const input of ["pointerdown", "keydown"]) window.addEventListener(input, () => stop.abort(), { capture: true, signal: stop.signal });
}

// data-select="<title>" (the Try it live page): the calendar or the Gantt chart opens with that event or task
// selected, so its panel shows an answer rather than "Select an event"; a reader's click, as PSU has no parameter for it
function selectOnOpen(el) {
    const title = el.dataset.select;
    if (!title) {
        return;
    }
    const pick = () => [...el.querySelectorAll(".udec-event, .udgt .wx-table .wx-row")].find((e) => e.textContent.includes(title));
    const observer = new MutationObserver(() => {
        const event = pick();
        if (event) {
            observer.disconnect();
            keepPlace(el);
            event.click();
        }
    });
    observer.observe(el, { childList: true, subtree: true });
}

async function mount(el) {
    if (roots.has(el)) {
        return;
    }
    roots.set(el, null);
    // the site's picture view (image-zoom.js) would take the clicks on the component's own pictures
    el.classList.add("no-zoom");
    labelLive(el);
    noteAppLinks(el);
    const id = el.getAttribute("data-example");
    let root = null;
    try {
        const all = await loadExamples();
        const example = all[id];
        if (!example) {
            throw new Error(`no example "${id}" in examples.json`);
        }
        const load = COMPONENTS[example.component] || COMPONENTS.echarts;
        const { Component, styles, pageStyles, ...parts } = await load();
        root = createRoot(styles ? isolatedContainer(el, styles) : pageStyles ? pageContainer(el, pageStyles) : el);
        roots.set(el, root);
        root.render(<WithState Component={Component} props={propsOf(example, el, parts)} />);
        selectOnOpen(el);
    } catch (e) {
        if (!root) {
            root = createRoot(el);
            roots.set(el, root);
        }
        root.render(<div role="alert" className="psu-example-error">Example {id}: {String(e && e.message ? e.message : e)}</div>);
    }
}

// pages change without a reload (Zensical's instant navigation): mount new placeholders, free old ones
function scan() {
    for (const [el, root] of roots) {
        if (!el.isConnected) {
            if (root) {
                root.unmount();
            }
            roots.delete(el);
        }
    }
    const added = [...document.querySelectorAll(".psu-example[data-example]")].filter((el) => !roots.has(el));
    // a change that adds no example must not start the release of the heading
    if (added.length > 0) {
        holdLinkedHeading();
        const held = linkedHeading;
        Promise.all(added.map(mount)).then(() => held && held === linkedHeading && releaseWhenSettled());
    }
}

function start() {
    syncTheme();
    for (const input of ["wheel", "touchstart", "pointerdown", "keydown"]) window.addEventListener(input, releaseLinkedHeading, { capture: true, passive: true });
    // play does not bubble
    document.addEventListener("play", loadOnPlay, true);
    new MutationObserver(syncTheme).observe(document.body, { attributes: true, attributeFilter: ["data-md-color-scheme"] });
    new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
    scan();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
} else {
    start();
}
