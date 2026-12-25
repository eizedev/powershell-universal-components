import { callEndpoint } from "../../../shared/js/endpointAnswer.js";
import { labelsOf } from "./labels.js";
import { LEFT, onEscape } from "./leave.js";
import { library, stopRunningTour } from "./library.js";
import { prefersStillness } from "./motion.js";
import { classesOf, dress } from "./popover.js";
import { drawRing } from "./ring.js";
import { driveStep, popoverOptions, sharedOptions } from "./steps.js";
import { stageOf } from "./tokens.js";

/** One element of the page, lit up with a window beside it. */
export function createHighlight({ props, element, showContent }) {
    let current = null;

    const step = (shown) => driveStep({ ...shown, buttons: shown.noClose ? [] : ["Close"] }, { labels: labelsOf(shown.locale, shown.labels), onWrong: () => {} });

    function optionsOf(shown, onHidden) {
        const isStill = prefersStillness();
        // nothing to lose here, so a click anywhere ends it
        const closesOutside = !shown.noClose && String(shown.overlayClick).toLowerCase() !== "none";
        return {
            ...stageOf(element(), shown),
            ...sharedOptions({ waitForElement: 10000, ...shown }),
            ...popoverOptions(shown),
            animate: !shown.noAnimation && !isStill,
            smoothScroll: Boolean(shown.smoothScroll) && !isStill,
            allowClose: !shown.noClose,
            // its only key is Escape, which onEscape hears
            allowKeyboardControl: false,
            steps: [step(shown)],
            overlayClickBehavior: closesOutside ? "close" : "none",
            popoverClass: classesOf(shown.className),
            onPopoverRender: (popover) => {
                const host = dress(popover, { style: shown.style, hasContent: Boolean(shown.content), waiting: labelsOf(shown.locale, shown.labels).waiting });
                showContent(host && { host, content: shown.content });
            },
            onHighlighted: drawRing,
            onDestroyed: (_element, _step, { reason }) => onHidden(reason)
        };
    }

    /** Ends it; while it waits for its element, there is nothing driver.js could end. */
    function hide(reason = "stopped") {
        const { driver, end } = current ?? {};
        end?.(reason);
        driver?.destroy();
    }

    function show(changes) {
        hide();
        stopRunningTour();
        // Show-UDHighlight can point the same highlight at something else
        const shown = { ...props(), ...changes };
        const about = { id: shown.id, element: shown.element ?? null };
        const away = new AbortController();
        const end = (reason) => {
            if (away.signal.aborted) return;
            away.abort();
            clearTimeout(current.timer);
            current = null;
            showContent(null);
            callEndpoint(props().onHide, { ...about, reason: LEFT.has(reason) ? reason : "stopped" });
        };
        const driver = library().driver(optionsOf(shown, end));
        onEscape(away.signal, () => {
            if (shown.noClose) return false;
            hide("escape");
            return true;
        });
        current = { driver, end, element: about.element, timer: shown.hideAfter ? setTimeout(hide, shown.hideAfter) : 0 };
        // a tour of one step: driver.js' own highlight() does not wait for an element
        driver.drive();
        callEndpoint(props().onShow, about);
    }

    return {
        run: ({ action, changes }) => (action === "show" ? show(changes) : hide()),
        read: () => ({ id: props().id, active: Boolean(current), element: current?.element ?? null }),
        destroy: () => hide()
    };
}
