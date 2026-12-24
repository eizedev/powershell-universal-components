import { callEndpoint } from "../../../shared/js/endpointAnswer.js";
import { labelsOf } from "./labels.js";
import { library } from "./library.js";
import { prefersStillness } from "./motion.js";
import { classesOf, dress } from "./popover.js";
import { driveStep, popoverOptions, sharedOptions } from "./steps.js";
import { stageOf } from "./tokens.js";

/** One element of the page, lit up with a window beside it. */
export function createHighlight({ props, element, showContent }) {
    let current = null;

    function optionsOf(shown, onHidden) {
        const isStill = prefersStillness();
        // nothing to lose here, so a click anywhere ends it
        const closesOutside = !shown.noClose && String(shown.overlayClick).toLowerCase() !== "none";
        return {
            ...stageOf(element, shown),
            ...sharedOptions({ waitForElement: 10000, ...shown }),
            ...popoverOptions(shown),
            showButtons: shown.noClose ? [] : ["close"],
            animate: !shown.noAnimation && !isStill,
            smoothScroll: Boolean(shown.smoothScroll) && !isStill,
            allowClose: !shown.noClose,
            overlayClickBehavior: closesOutside ? "close" : "none",
            popoverClass: classesOf(shown.className),
            onPopoverRender: (popover) => {
                const host = dress(popover, { style: shown.style, hasContent: Boolean(shown.content) });
                showContent(host && { host, content: shown.content });
            },
            onDestroyed: (_element, _step, { reason }) => onHidden(reason)
        };
    }

    function hide() {
        current?.driver.destroy();
    }

    function show(changes) {
        hide();
        // Show-UDHighlight can point the same highlight at something else
        const shown = { ...props(), ...changes };
        const about = { id: shown.id, element: shown.element ?? null };
        const driver = library().driver(optionsOf(shown, (reason) => {
            clearTimeout(current?.timer);
            current = null;
            showContent(null);
            callEndpoint(props().onHide, { ...about, reason: reason === "api" ? "stopped" : reason });
        }));
        current = { driver, element: about.element, timer: shown.hideAfter ? setTimeout(hide, shown.hideAfter) : 0 };
        driver.highlight(driveStep(shown, { labels: labelsOf(shown.locale, shown.labels), onWrong: () => {} }));
        callEndpoint(props().onShow, about);
    }

    return {
        run: ({ action, changes }) => (action === "show" ? show(changes) : hide()),
        read: () => ({ id: props().id, active: Boolean(current), element: current?.element ?? null }),
        destroy: hide
    };
}
