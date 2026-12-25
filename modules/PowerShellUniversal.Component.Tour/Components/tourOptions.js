import { prefersStillness } from "./motion.js";
import { classesOf, dress } from "./popover.js";
import { driveStep, popoverOptions, sharedOptions } from "./steps.js";
import { asHtml, asPattern } from "./text.js";
import { stageOf } from "./tokens.js";

/**
 * A tour's props as driver.js' options.
 * @param {{ element: Element, props: object, labels: object, showContent: Function, onWrong: (step: object, isValue: boolean) => void }} tour
 * @param {object} events what the tour does at each turn, such as onNextClick
 */
export function tourOptions({ element, props, labels: texts, showContent, onWrong }, events) {
    const steps = props.steps ?? [];
    const close = props.noClose ? [] : ["Close"];
    // a button for closing that does nothing would be a trap
    const usable = (names) => (names && props.noClose ? [names].flat().filter((name) => String(name).toLowerCase() !== "close") : names);
    return {
        ...stageOf(element, props),
        ...sharedOptions({ waitForElement: 10000, ...props }),
        ...popoverOptions({ ...props, buttons: usable(props.buttons ?? ["Next", "Previous", "Close"]) }),
        nextBtnText: asHtml(texts.next),
        prevBtnText: asHtml(texts.previous),
        doneBtnText: asHtml(texts.done),
        closeBtnLabel: texts.close,
        progressText: asPattern(texts.progress),
        showProgress: !props.hideProgress && steps.length > 1,
        animate: !props.noAnimation && !prefersStillness(),
        smoothScroll: Boolean(props.smoothScroll) && !prefersStillness(),
        allowScroll: !props.lockScroll,
        allowClose: !props.noClose,
        allowKeyboardControl: !props.noKeyboard,
        overlayClickBehavior: { close: "close", next: "nextStep" }[String(props.overlayClick).toLowerCase()] ?? "none",
        popoverClass: classesOf(props.className),
        steps: steps.map((step, index) => {
            // nothing to go back to
            const buttons = index === 0 && !props.buttons ? ["Next", ...close] : undefined;
            const drive = driveStep({ side: props.side, align: props.align, requireAction: props.requireAction, ...step, buttons: usable(step.buttons ?? buttons) }, { labels: texts, onWrong });
            if (step.className) drive.popover.popoverClass = classesOf(props.className, step.className);
            return drive;
        }),
        onPopoverRender: (popover, { index }) => {
            const step = steps[index];
            const host = dress(popover, { style: { ...props.style, ...step?.style }, hasContent: Boolean(step?.content), waiting: texts.waiting });
            showContent(host && { host, content: step.content });
        },
        ...events
    };
}
