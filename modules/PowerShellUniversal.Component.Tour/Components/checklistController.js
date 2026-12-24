import { callEndpoint } from "../../../shared/js/endpointAnswer.js";
import { labelsOf } from "./labels.js";
import { library } from "./library.js";
import { linkOf, openPage } from "./pages.js";
import { classesOf, setStyle } from "./popover.js";
import { onSignal, signal } from "./signals.js";
import { isCurrent, storeOf } from "./storage.js";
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

/** What is done: what the reader did before, and what the app says is done. */
export function doneItems(record, { version, items = [] }) {
    const kept = isCurrent(record, version) ? (record.completed ?? []) : [];
    const known = new Set(items.map((item) => item.name));
    return [...new Set([...kept.filter((name) => known.has(name)), ...items.filter((item) => item.completed).map((item) => item.name)])];
}

/** A list of first steps in a corner of the page. */
export function createChecklist({ props }) {
    const { id, version, items = [], hideWhenComplete } = props();
    const store = storeOf("checklist", props());
    let list = null;
    let root = null;
    let isGone = false;

    const progress = () => list?.getProgress() ?? { completed: [], done: 0, total: items.length };
    const save = (open) => store.write({ version, completed: progress().completed, open });
    const about = (item) => ({ id, item: item ?? null, ...progress() });

    /** driver.js has these texts in English only. */
    function translate() {
        const labels = labelsOf(props().locale, props().labels);
        root?.querySelector(".driver-checklist-close-btn").setAttribute("aria-label", labels.close);
        root?.querySelectorAll(".driver-checklist-item").forEach((row, i) => {
            const isDone = row.classList.contains("driver-checklist-item-done");
            row.querySelector("button.driver-checklist-check")?.setAttribute("aria-label", fill(labels.markDone, { title: items[i].title }));
            row.querySelector(".driver-checklist-sr-only").textContent = isDone ? ` (${labels.itemDone})` : "";
        });
    }

    function onClick(item) {
        if (item.tour) {
            list.close();
            signal("start", { id: item.tour });
        }
        if (item.onClick) callEndpoint(props()[item.onClick], about(item.name));
        if (item.href) openLink(item.href);
    }

    function draw(record) {
        const completed = doneItems(record, props());
        if (hideWhenComplete && completed.length === items.length) return;
        list = library().checklist({
            ...optionsOf(props(), labelsOf(props().locale, props().labels)),
            completed,
            items: items.map((item) => itemOf(item, onClick)),
            onProgress() {
                save(list.isOpen());
                // driver.js writes its own texts after this
                queueMicrotask(translate);
            },
            onItemComplete: (item) => callEndpoint(props().onItemComplete, about(item.id)),
            onComplete() {
                callEndpoint(props().onComplete, about());
                if (hideWhenComplete) list.hide();
            },
            onEvent({ type }) {
                if (!isGone && (type === "opened" || type === "closed")) save(type === "opened");
            }
        });
        list.show();
        root = document.getElementById(`driver-checklist-${id}`).parentElement;
        setStyle(root, props().style);
        translate();
        if (isCurrent(record, version) ? record.open : props().open) list.open();
    }

    store.read().then((record) => {
        if (!isGone) draw(record);
    });

    const stop = onSignal("ended", ({ id: tour, state }) => {
        if (state !== "finished") return;
        for (const item of items) if (item.tour === tour && !item.noAutoComplete) list?.complete(item.name);
    });

    return {
        run({ action, items: names = [] }) {
            if (!list) return;
            if (["open", "close", "reset"].includes(action)) list[action]();
            else if (["complete", "uncomplete"].includes(action)) for (const name of names) list[action](name);
            translate();
        },
        read: () => ({ id, open: list?.isOpen() ?? false, ...progress() }),
        destroy() {
            isGone = true;
            stop();
            list?.hide();
        }
    };
}
