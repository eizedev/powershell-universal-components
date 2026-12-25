import { callEndpoint } from "../../../shared/js/endpointAnswer.js";
import { labelsOf } from "./labels.js";
import { library } from "./library.js";
import { prefersStillness } from "./motion.js";
import { isOnPage, openPage } from "./pages.js";
import { classesOf, dress } from "./popover.js";
import { onSignal, signal } from "./signals.js";
import { driveStep, popoverOptions, sharedOptions, watchSilent } from "./steps.js";
import { endJourney, firstStep, readJourney, saveJourney, storeOf } from "./storage.js";
import { asHtml, asPattern } from "./text.js";
import { verdictOf } from "./verdict.js";
import { valueOf } from "./target.js";
import { stageOf } from "./tokens.js";

/*
 * One tour, from its first step to its end. It lives beside the React component and not in it: PSU mounts
 * the component again while the tour runs (a modal opens, the theme changes), and the tour has to stay.
 */

// the browser's own way to say how the reader left; "api" is a script or a page that went
const LEFT = new Set(["close", "escape", "overlay"]);
// a click of the reader may already lead to the next page; only when it does not, the tour goes there
const OWN_WAY = 250;


function createTour(id) {
    let place = null;
    let attached = false;
    let leaving = 0;
    let run = null;
    let ended = null;

    const now = () => place.props();
    const steps = () => now().steps ?? [];
    const labels = () => labelsOf(now().locale, now().labels);
    const store = () => storeOf("tour", now());
    const payload = (index) => ({ id, step: steps()[index]?.name ?? null, index, count: steps().length });

    function wrong(step) {
        if (run?.busy) return;
        run?.driver.nudge(step.feedback ? asHtml(step.feedback) : undefined);
    }

    /** Ends the window without telling anyone: the tour goes on elsewhere, or its page is gone. */
    function put(away) {
        const current = run;
        run = null;
        if (library().active === id) library().active = null;
        place.showContent(null);
        current.away.abort();
        if (away) current.driver.destroy();
    }

    async function finish(reason) {
        const { index } = run;
        put(false);
        const state = reason === "done" ? "finished" : LEFT.has(reason) ? "closed" : "stopped";
        ended = state;
        if (state !== "stopped") await store().write({ version: now().version, state, step: index });
        signal("ended", { id, state });
        const event = { ...payload(index), reason: state === "closed" ? reason : state };
        if (state === "finished") callEndpoint(now().onFinish, event);
        else callEndpoint(now().onClose, event);
    }

    /** Leads to the page of a step; the tour goes on there, in this component or in the one on that page. */
    function travel(index) {
        const { page } = steps()[index];
        saveJourney(id, index);
        put(true);
        setTimeout(() => {
            if (!isOnPage(page)) openPage(page);
            setTimeout(arrive, 0);
        }, OWN_WAY);
    }

    /** Goes on with a tour that was on its way to this page. */
    function arrive() {
        const index = readJourney(id);
        if (index === null || !attached || run || !steps()[index] || !isOnPage(steps()[index].page)) return false;
        endJourney(id);
        start(index, true);
        return true;
    }

    /** Moves to a step: its page first, then its -OnEnter, which may open what the step points at. */
    async function go(index, move) {
        const step = steps()[index];
        if (step && !isOnPage(step.page)) return travel(index);
        const current = run;
        if (step?.onEnter) await callEndpoint(now()[step.onEnter], payload(index));
        if (run === current) move(current.driver);
        return undefined;
    }

    async function next() {
        const current = run;
        if (!current || current.busy) return;
        const { index } = current;
        const step = steps()[index];
        if (step?.onCheck) {
            current.busy = true;
            current.driver.getState("popover")?.wrapper.setAttribute("aria-busy", "true");
            const target = current.driver.getActiveElement();
            const verdict = verdictOf(await callEndpoint(now()[step.onCheck], { ...payload(index), value: target ? valueOf(target) : null }));
            current.busy = false;
            if (run !== current || current.index !== index) return;
            current.driver.getState("popover")?.wrapper.removeAttribute("aria-busy");
            if (!verdict.ok) {
                const message = verdict.failed ? labels().checkFailed : (verdict.message ?? step.feedback);
                current.driver.nudge(message ? asHtml(message) : undefined);
                return;
            }
        }
        await go(index + 1, (driver) => driver.moveNext());
    }

    function shown(target, index) {
        run.index = index;
        const step = steps()[index];
        if (target) {
            const { signal: left } = run.step;
            watchSilent(target, step, left, { done: () => run?.driver.advance(), onWrong: () => wrong(step) });
        }
        callEndpoint(now().onStep, payload(index));
    }

    function options() {
        const props = now();
        const texts = labels();
        return {
            ...stageOf(place.element, props),
            ...sharedOptions({ waitForElement: 10000, ...props }),
            ...popoverOptions(props),
            nextBtnText: asHtml(texts.next),
            prevBtnText: asHtml(texts.previous),
            doneBtnText: asHtml(texts.done),
            closeBtnLabel: texts.close,
            progressText: asPattern(texts.progress),
            showProgress: !props.hideProgress && steps().length > 1,
            animate: !props.noAnimation && !prefersStillness(),
            smoothScroll: Boolean(props.smoothScroll) && !prefersStillness(),
            allowScroll: !props.lockScroll,
            allowClose: !props.noClose,
            allowKeyboardControl: !props.noKeyboard,
            overlayClickBehavior: { close: "close", next: "nextStep" }[String(props.overlayClick).toLowerCase()] ?? "none",
            popoverClass: classesOf(props.className),
            steps: steps().map((step, index) => {
                // nothing to go back to
                const buttons = index === 0 && !props.buttons ? ["Next", "Close"] : undefined;
                const drive = driveStep({ side: props.side, align: props.align, buttons, ...step }, { labels: texts, onWrong: wrong });
                if (step.className) drive.popover.popoverClass = classesOf(props.className, step.className);
                return drive;
            }),
            onPopoverRender: (popover, { index }) => {
                const step = steps()[index];
                const host = dress(popover, { style: { ...props.style, ...step?.style }, hasContent: Boolean(step?.content) });
                place.showContent(host && { host, content: step.content });
            },
            onHighlightStarted: (target, _step, { index }) => {
                run.step?.abort();
                run.step = new AbortController();
                shown(target, index);
            },
            onNextClick: () => void next(),
            onPrevClick: () => void go(run.index - 1, (driver) => driver.movePrevious()),
            onDestroyed: (_element, _step, { reason }) => {
                if (run) finish(run.reason ?? reason);
            }
        };
    }

    /** Escape inside a modal of PSU belongs to the modal, which would close below the tour. */
    function leaveOnEscape(event) {
        const inModal = document.activeElement?.closest(".MuiModal-root");
        const hasOpenList = document.querySelector(".MuiPopover-root, .MuiAutocomplete-popper");
        if (event.key !== "Escape" || !inModal || hasOpenList || now().noClose || now().noKeyboard) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        run.reason = "escape";
        run.driver.destroy();
    }

    /** The reader went to another page on their own, such as with the browser's back button. */
    function leaveOnPageChange() {
        setTimeout(() => {
            if (!run || isOnPage(steps()[run.index]?.page)) return;
            run.reason = "stopped";
            run.driver.destroy();
        }, 0);
    }

    /** Starts at a step; a tour that goes on after a page change does not start anew for the app. */
    function start(index = 0, isGoingOn = false) {
        if (!attached || !steps().length) return;
        if (run) put(true);
        const step = steps()[index];
        if (!isOnPage(step.page)) {
            run = { driver: { destroy() {} }, away: new AbortController(), index };
            travel(index);
            return;
        }
        const driver = library().driver(options());
        run = { driver, index, away: new AbortController(), step: null, busy: false, reason: null };
        library().active = id;
        window.addEventListener("keydown", leaveOnEscape, { capture: true, signal: run.away.signal });
        window.addEventListener("popstate", leaveOnPageChange, { signal: run.away.signal });
        ended = null;
        if (!isGoingOn) callEndpoint(now().onStart, payload(index));
        go(index, (d) => d.drive(index));
    }

    async function startByItself() {
        const index = firstStep(await store().read(), now(), steps().length);
        if (index < 0) return;
        await new Promise((resolve) => setTimeout(resolve, now().autoStartDelay ?? 0));
        if (!attached || run) return;
        if (library().active === null) {
            start(index);
            return;
        }
        // one tour at a time: this one waits for the other to end
        const stop = onSignal("ended", () => {
            stop();
            startByItself();
        });
    }

    const commands = {
        start({ step }) {
            const index = step ? steps().findIndex(({ name }) => name === step) : 0;
            if (index < 0) console.warn(`Start-UDTour: the tour "${id}" has no step "${step}".`);
            else start(index);
        },
        stop() {
            if (!run) return;
            run.reason = "stopped";
            run.driver.destroy();
        },
        next({ from }) {
            if (!from || steps()[run?.index]?.name === from) next();
        },
        nudge: ({ text }) => run?.driver.nudge(asHtml(text)),
        async reset() {
            ended = null;
            endJourney(id);
            await store().write(null);
        }
    };

    return {
        /** The component is on the page, for the first time or again. */
        attach(context) {
            place = context;
            clearTimeout(leaving);
            if (attached) return;
            attached = true;
            if (!arrive() && now().autoStart) startByItself();
        },
        /** The component left. When PSU only mounts it again, it is back in the same task. */
        detach() {
            leaving = setTimeout(() => {
                attached = false;
                if (run) put(true);
            }, 0);
        },
        run: (command) => commands[command.action]?.(command),
        read: () => ({ id, active: Boolean(run), step: run ? (steps()[run.index]?.name ?? null) : null, index: run?.index ?? null, count: steps().length, state: run ? "running" : ended })
    };
}

/** The tour of a component: the one a component before it left running, or a new one. */
export function openTour(context) {
    const { id } = context.props();
    const { tours } = library();
    if (!tours.has(id)) tours.set(id, createTour(id));
    const tour = tours.get(id);
    tour.attach(context);
    const stop = onSignal("start", (detail) => detail.id === id && tour.run({ action: "start" }));
    return {
        run: tour.run,
        read: tour.read,
        destroy() {
            stop();
            tour.detach();
        }
    };
}
