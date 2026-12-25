import { callEndpoint } from "../../../shared/js/endpointAnswer.js";
import { labelsOf } from "./labels.js";
import { LEFT, onEscape } from "./leave.js";
import { library, stopRunning } from "./library.js";
import { prefersStillness } from "./motion.js";
import { classesOf, dress } from "./popover.js";
import { drawRing } from "./ring.js";
import { driveStep, popoverOptions, sharedOptions } from "./steps.js";
import { stageOf } from "./tokens.js";
import { followElement } from "./watchPage.js";
import { whenThere } from "./whenThere.js";

/** One element of the page, lit up with a window beside it. */
export function createHighlight({ props, element, showContent }) {
    let current = null;

    function optionsOf(shown, onHidden) {
        const isStill = prefersStillness();
        // nothing to lose here, so a click anywhere ends it
        const closesOutside = !shown.noClose && String(shown.overlayClick).toLowerCase() !== "none";
        return {
            ...stageOf(element(), shown),
            ...sharedOptions(shown),
            ...popoverOptions(shown),
            animate: !shown.noAnimation && !isStill,
            smoothScroll: Boolean(shown.smoothScroll) && !isStill,
            allowClose: !shown.noClose,
            overlayClickBehavior: closesOutside ? "close" : "none",
            popoverClass: classesOf(shown.className, !(shown.title || shown.text || shown.content) && "udtour-wordless"),
            onPopoverRender: (popover) => {
                const host = dress(popover, { style: shown.style, hasContent: Boolean(shown.content) });
                showContent(host && { host, content: shown.content });
            },
            onHighlighted: drawRing,
            onDestroyed: (_element, _step, { reason }) => onHidden(reason)
        };
    }

    /** Ends it, also while it waits for its element and driver.js knows nothing of it yet. */
    function hide(reason = "stopped") {
        const { driver, end } = current ?? {};
        end?.(reason);
        driver?.destroy();
    }

    function show(changes) {
        hide();
        stopRunning();
        // Show-UDHighlight can point the same highlight at something else
        const shown = { ...props(), ...changes };
        const about = { id: shown.id, element: shown.element ?? null };
        const away = new AbortController();
        const run = { element: about.element };
        const end = (reason) => {
            if (away.signal.aborted) return;
            away.abort();
            clearTimeout(run.timer);
            current = null;
            library().stopHighlight = null;
            showContent(null);
            callEndpoint(props().onHide, { ...about, reason: LEFT.has(reason) ? reason : "stopped" });
        };
        run.end = end;
        current = run;
        library().stopHighlight = hide;
        onEscape(away.signal, () => {
            if (shown.noClose) return false;
            hide("escape");
            return true;
        });
        const stopWaiting = whenThere(shown.element, shown.waitForElement ?? 10000, () => {
            run.driver = library().driver(optionsOf(shown, end));
            if (shown.hideAfter) run.timer = setTimeout(hide, shown.hideAfter);
            run.driver.highlight(driveStep({ ...shown, buttons: shown.noClose ? [] : ["Close"] }, { labels: labelsOf(shown.locale, shown.labels), onWrong: () => {} }));
            followElement(run.driver, away.signal);
            callEndpoint(props().onShow, about);
        });
        away.signal.addEventListener("abort", stopWaiting);
    }

    return {
        run: ({ action, changes }) => (action === "show" ? show(changes) : hide()),
        read: () => ({ id: props().id, active: Boolean(current), element: current?.element ?? null }),
        destroy: () => hide()
    };
}
