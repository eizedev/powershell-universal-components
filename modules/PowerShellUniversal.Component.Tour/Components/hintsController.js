import { callEndpoint } from "../../../shared/js/endpointAnswer.js";
import { labelsOf } from "./labels.js";
import { library } from "./library.js";
import { classesOf, dress } from "./popover.js";
import { signal } from "./signals.js";
import { popoverOptions } from "./steps.js";
import { isCurrent, isDismissed, storeOf } from "./storage.js";
import { findTarget } from "./target.js";
import { asHtml, fill } from "./text.js";
import { stageOf } from "./tokens.js";
import { watchPage } from "./watchPage.js";

const lower = (value) => value && String(value).toLowerCase();

/** One hint for driver.js; `marks` are the classes that say whose beacon it is. */
function hintOf(hint, { group, labels, marks, showContent, onTour }) {
    return {
        id: hint.name,
        element: () => findTarget(hint.element),
        data: hint,
        beacon: {
            side: lower(hint.beaconSide) ?? "top", align: lower(hint.beaconAlign) ?? "end", offsetX: hint.offsetX ?? 0, offsetY: hint.offsetY ?? 0,
            animate: !(hint.noAnimation || group.noAnimation), className: classesOf(...marks, hint.className)
        },
        popover: {
            ...popoverOptions(hint),
            title: hint.title && asHtml(hint.title),
            description: hint.text && asHtml(hint.text),
            popoverClass: classesOf(group.className, hint.className),
            showButton: !hint.noButton,
            buttonText: asHtml(hint.buttonText || group.buttonText || labels.gotIt),
            onPopoverRender: (popover) => {
                const host = dress(popover, { style: { ...group.style, ...hint.style }, hasContent: Boolean(hint.content) });
                showContent(host && { host, content: hint.content });
            },
            ...(hint.tour ? { onButtonClick: () => onTour(hint) } : {})
        }
    };
}

/** The hints of a group: beacons on the page, and what the reader did with them. */
export function createHints({ props, element, showContent }) {
    let hints = null;
    let record = null;
    let isHidden = Boolean(props().startHidden);
    let isGone = false;
    let there = "";

    const { id } = props();
    // driver.js gives a beacon no id, so a class says whose it is
    const mark = `udtour-hints-${id}`;
    const markOf = (name) => `udtour-hint-${all().findIndex((hint) => hint.name === name)}`;
    const all = () => props().hints ?? [];
    const labels = () => labelsOf(props().locale, props().labels);

    /** Changes what is dismissed: { <name>: <version of the hint> }. */
    function save(change) {
        const group = props();
        const dismissed = { ...(isCurrent(record, group.version) ? record.dismissed : {}) };
        change(dismissed);
        record = { version: group.version, dismissed };
        storeOf("hints", group).write(record);
    }

    /** driver.js calls every beacon the same; a screen reader hears what each one is about. */
    function dressBeacons() {
        for (const beacon of document.querySelectorAll(`.driver-hint.${CSS.escape(mark)}`)) {
            const hint = all().find(({ name }) => beacon.classList.contains(markOf(name)));
            const title = hint?.title ?? hint?.text;
            if (title) beacon.setAttribute("aria-label", fill(labels().openHint, { title }));
            // below PSU's modals, unless it belongs into one
            beacon.classList.toggle("udtour-in-modal", Boolean(findTarget(hint?.element)?.closest(".MuiModal-root")));
        }
    }

    function draw() {
        const group = props();
        hints?.hide();
        const { overlayColor, overlayOpacity, popoverOffset } = stageOf(element, group);
        hints = library().hints({
            hints: all().filter((hint) => !isDismissed(record, group, hint)).map((hint) => hintOf(hint, {
                group, labels: labels(), marks: [mark, markOf(hint.name)], showContent,
                onTour: ({ name, tour }) => {
                    hints.dismiss(name);
                    signal("start", { id: tour });
                }
            })),
            overlay: Boolean(group.overlay),
            overlayColor,
            overlayOpacity,
            popoverOffset,
            onOpen: (_element, { data }) => {
                callEndpoint(props().onOpen, { id, hint: data.name });
            },
            onDismiss: (_element, { data }) => {
                showContent(null);
                save((dismissed) => {
                    dismissed[data.name] = data.version ?? "";
                });
                callEndpoint(props().onDismiss, { id, hint: data.name });
            }
        });
        if (isHidden) return;
        hints.show();
        dressBeacons();
    }

    storeOf("hints", props()).read().then((kept) => {
        if (isGone) return;
        record = kept;
        draw();
    });

    // PSU loads parts of the page later and redraws others: a hint shows once its element is there
    const stopWatching = watchPage(() => {
        if (!hints || isHidden) return;
        const now = all().map((hint) => (findTarget(hint.element) ? 1 : 0)).join("");
        if (now !== there) hints.show();
        hints.refresh();
        if (now === there) return;
        there = now;
        dressBeacons();
    });

    const commands = {
        show() {
            isHidden = false;
            draw();
        },
        hide() {
            isHidden = true;
            draw();
        },
        open: ({ hint }) => hints?.open(hint),
        dismiss: ({ hint }) => hints?.dismiss(hint),
        restore({ hint }) {
            save((dismissed) => {
                for (const name of hint ? [hint] : Object.keys(dismissed)) delete dismissed[name];
            });
            draw();
        }
    };

    return {
        run: (command) => commands[command.action]?.(command),
        read: () => ({ id, visible: !isHidden, open: hints?.getActive()?.id ?? null, dismissed: all().filter((hint) => isDismissed(record, props(), hint)).map((hint) => hint.name) }),
        destroy() {
            isGone = true;
            stopWatching();
            hints?.hide();
        }
    };
}
