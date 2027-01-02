import { callEndpoint } from "../../../shared/js/endpointAnswer.js";
import { labelsOf } from "./labels.js";
import { library } from "./library.js";
import { linkOf, openPage } from "../../../shared/js/pages.js";
import { classesOf, setStyle } from "./popover.js";
import { onSignal, startTour } from "./signals.js";
import { doneItems, isCurrent, storeOf } from "./storage.js";
import { asHtml, asPattern, fill } from "./text.js";

const POSITIONS = { bottomright: "bottom-right", bottomleft: "bottom-left", topright: "top-right", topleft: "top-left" };

/** The texts and the look of the list for driver.js. */
function optionsOf(props, labels) {
    const text = (value) => (value ? asHtml(value) : undefined);
    return {
        id: props.id,
        title: asHtml(props.title || labels.checklist),
        description: text(props.text),
        launcherText: text(props.launcherText),
        completeTitle: text(props.completeTitle),
        completeDescription: text(props.completeText),
        completeLauncherText: text(props.completeLauncherText),
        progressText: asPattern(labels.checklistProgress),
        launcherProgressText: asPattern(labels.launcherProgress),
        launcher: !props.noLauncher,
        position: POSITIONS[String(props.position).toLowerCase()] ?? "bottom-right",
        offset: { x: props.offsetX, y: props.offsetY },
        className: classesOf(props.className),
        allowManualComplete: Boolean(props.allowManual)
    };
}

/** One item for driver.js: it is done with a click, or later when a tour or a script says so. */
function itemOf(item, onClick) {
    const waits = item.tour || item.noAutoComplete;
    const does = item.tour || item.href || item.onClick;
    return {
        id: item.name,
        title: asHtml(item.title),
        description: item.text && asHtml(item.text),
        allowManualComplete: item.allowManual,
        ...(does ? { action: () => onClick(item) } : {}),
        ...(waits ? { completeWhen: () => false } : {})
    };
}

function openLink(href) {
    const link = linkOf(href);
    if (!link) console.warn(`New-UDChecklistItem: -Href "${href}" is no page of the app and no web address.`);
    else if (link.page) openPage(link.page);
    else window.open(link.address, "_blank", "noopener");
}

/** driver.js has these texts in English only. */
function translateList(root, items, labels) {
    root.querySelector(".driver-checklist-close-btn").setAttribute("aria-label", labels.close);
    root.querySelectorAll(".driver-checklist-item").forEach((row, i) => {
        const isDone = row.classList.contains("driver-checklist-item-done");
        row.querySelector("button.driver-checklist-check")?.setAttribute("aria-label", fill(labels.markDone, { title: items[i].title }));
        row.querySelector(".driver-checklist-sr-only").textContent = isDone ? ` (${labels.itemDone})` : "";
    });
}

/**
 * The items whose tour was finished where the list was not: on another page, or before the app had it. A tour
 * finished before the reader started over (`since`), or before the item lost its tick (`unticked`), no longer counts.
 */
async function finishedElsewhere({ items = [], storage, storageKey }, { completed, since, unticked }) {
    const names = [];
    for (const { name, tour, noAutoComplete } of items) {
        if (!tour || noAutoComplete || completed.includes(name)) continue;
        const seen = await storeOf("tour", { id: tour, storage, storageKey }).read();
        if (seen?.state === "finished" && seen.at > Math.max(since, Object.hasOwn(unticked, name) ? unticked[name] : 0)) names.push(name);
    }
    return names;
}

/** A list of first steps in a corner of the page. */
export function createChecklist({ props }) {
    const { id } = props();
    let list = null;
    let root = null;
    let record = null;
    let isGone = false;
    // ticks from before the list is there
    const early = new Set();

    const items = () => props().items ?? [];
    const progress = () => list?.getProgress() ?? { completed: [], done: 0, total: items().length };
    const about = (item) => ({ id, item: item ?? null, ...progress() });

    function save(change) {
        record = { ...record, version: props().version, ...change };
        storeOf("checklist", props()).write(record);
    }

    const translate = () => root && translateList(root, items(), labelsOf(props().locale, props().labels));

    function onClick(item) {
        // the list hides during the tour and is back after it, with the tick
        if (item.tour) startTour(item.tour, "New-UDChecklistItem");
        if (item.onClick) callEndpoint(props()[item.onClick], about(item.name));
        if (!item.href) return;
        // on a phone the list would cover the page
        if (window.matchMedia("(max-width: 480px)").matches) list.close();
        // the tick is saved first: the next page may bring a list of its own
        setTimeout(() => openLink(item.href), 0);
    }

    /** Takes the list away once everything is done, and brings it back when a tick went. */
    function settle() {
        const { done, total } = progress();
        if (props().hideWhenComplete && done === total) {
            list.hide();
        } else if (!list.isVisible()) {
            list.show();
            root = document.getElementById(`driver-checklist-${id}`).parentElement;
            setStyle(root, props().style);
        }
        translate();
    }

    function draw() {
        const { open } = record;
        list = library().checklist({
            ...optionsOf(props(), labelsOf(props().locale, props().labels)),
            completed: record.completed,
            items: items().map((item) => itemOf(item, onClick)),
            onProgress() {
                const { completed } = progress();
                const gone = record.completed.filter((name) => !completed.includes(name));
                save({ completed, unticked: { ...record.unticked, ...Object.fromEntries(gone.map((name) => [name, Date.now()])) } });
                // driver.js writes its own texts after this
                queueMicrotask(translate);
            },
            onItemComplete: (item) => callEndpoint(props().onItemComplete, about(item.id)),
            onComplete() {
                callEndpoint(props().onComplete, about());
                settle();
            },
            onEvent({ type }) {
                if (!isGone && (type === "opened" || type === "closed")) save({ open: type === "opened" });
            }
        });
        settle();
        if (open) list.open();
        for (const name of early) list.complete(name);
        early.clear();
    }

    /** What the browser remembers, for this version of the list. */
    function recordFrom(kept) {
        const { version, open } = props();
        const isSame = isCurrent(kept, version);
        const since = isSame ? (Number(kept.since) || 0) : kept ? Date.now() : 0;
        const unticked = (isSame && kept.unticked) || {};
        return { version, completed: doneItems(kept, props()), open: Boolean(isSame ? kept.open : open), since, unticked };
    }

    async function load() {
        const kept = await storeOf("checklist", props()).read();
        record = recordFrom(kept);
        if (kept && !isCurrent(kept, record.version)) save();
        for (const name of await finishedElsewhere(props(), record)) early.add(name);
        if (!isGone) draw();
    }
    load();

    const stop = onSignal("ended", ({ id: tour, state }) => {
        if (state !== "finished") return;
        for (const item of items()) {
            if (item.tour !== tour || item.noAutoComplete) continue;
            if (list) list.complete(item.name);
            else early.add(item.name);
        }
    });

    function setTicks(action, names) {
        for (const name of names) {
            if (items().some((item) => item.name === name)) list[action](name);
            else console.warn(`Set-UDChecklist: "${name}" is no item of "${id}".`);
        }
    }

    return {
        run({ action, items: names = [] }) {
            if (!list) return;
            if (action === "reset") save({ since: Date.now(), unticked: {} });
            if (["complete", "uncomplete"].includes(action)) setTicks(action, names);
            else if (["open", "close", "reset"].includes(action)) list[action]();
            settle();
        },
        read: () => ({ id, open: list?.isOpen() ?? false, ...progress() }),
        // PSU loaded the part of the page again, with other items
        update() {
            if (!list) return;
            const { open } = record;
            isGone = true;
            list.hide();
            isGone = false;
            record = { ...recordFrom(record), open };
            draw();
        },
        destroy() {
            isGone = true;
            stop();
            list?.hide();
        }
    };
}
