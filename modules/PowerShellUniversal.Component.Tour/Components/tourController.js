import { callEndpoint } from "../../../shared/js/endpointAnswer.js";
import { labelsOf } from "./labels.js";
import { LEFT, onEscape } from "./leave.js";
import { library, stopRunning } from "./library.js";
import { currentPage, isOnPage, openPage } from "../../../shared/js/pages.js";
import { drawRing } from "./ring.js";
import { onSignal, signal as tell } from "./signals.js";
import { canCorrect, isReady, isWrong, offerNext, watchSilent } from "./steps.js";
import { endJourney, firstStep, isCurrent, readJourney, saveJourney, saveRebuild, storeOf } from "./storage.js";
import { valueOf } from "./target.js";
import { asHtml } from "./text.js";
import { tourOptions } from "./tourOptions.js";
import { verdictOf } from "./verdict.js";
import { followElement, watchPage } from "./watchPage.js";

// a click of the reader may already lead to the next page; only when it does not, the tour goes there
const OWN_WAY = 250;
// by then, a page that has the tour has taken it over
const ARRIVED = 10000;

/** Asks a step's -OnCheck, with the value of the element the step points at. */
async function askCheck(driver, endpoint, payload) {
    const target = driver.getActiveElement();
    return verdictOf(await callEndpoint(endpoint, { ...payload, value: target ? valueOf(target) : null }));
}

/** Runs work() with the tour busy: until it is done, another click or key does nothing. */
async function whileBusy(run, work) {
    const { wrapper } = run.driver.getState("popover") ?? {};
    run.busy = true;
    wrapper?.setAttribute("aria-busy", "true");
    try {
        return await work();
    } finally {
        wrapper?.removeAttribute("aria-busy");
        run.busy = false;
    }
}

/**
 * Puts the focus back where the reader was before the tour. driver.js remembers the button of the window
 * before instead, which is gone by then. A reader who is in a field already stays there.
 */
function returnFocus(origin) {
    setTimeout(() => {
        const { activeElement, body } = document;
        if (!activeElement || activeElement === body) origin?.focus?.({ preventScroll: true });
    }, 0);
}

/** One tour, from its first step to its end. */
class Tour {
    #id;
    // the component on the page: its props, its element and its place for PSU components
    #place;
    #isGone = false;
    #openedOn = null;
    // the tour while it runs: { driver, index, page, origin, away, step, busy, done, isMissing, isReady, entered, isLedOn, reason }
    #run = null;
    #ended = null;

    constructor(place) {
        this.#place = place;
        this.#id = place.props().id;
    }

    /** The component is on the page: the tour goes on here, or starts by itself. */
    open() {
        this.#openedOn = currentPage();
        if (!this.#arrive() && this.#props.autoStart) this.#startByItself();
    }

    get #props() {
        return this.#place.props();
    }

    get #steps() {
        return this.#props.steps ?? [];
    }

    get #labels() {
        return labelsOf(this.#props.locale, this.#props.labels);
    }

    get #store() {
        return storeOf("tour", this.#props);
    }

    #payload(index) {
        return { id: this.#id, step: this.#steps[index]?.name ?? null, index, count: this.#steps.length };
    }

    /** Shakes the window and says what is still to do. */
    #nudge(message) {
        this.#run?.driver.nudge(message ? asHtml(message) : undefined);
    }

    #wrong(step, isValue) {
        // a click beside a step that asks for nothing is no wrong turn
        if (!isValue && this.#run?.isReady) return;
        if (!this.#run?.busy) this.#nudge(step.feedback || this.#labels.actionNeeded);
    }

    /** Ends the window without telling anyone: the tour goes on elsewhere, or its page is gone. */
    #put(isOpen) {
        const run = this.#run;
        this.#run = null;
        if (library().active === this.#id) library().active = null;
        this.#place.showContent(null);
        run.away.abort();
        run.step?.abort();
        if (isOpen) run.driver.destroy();
    }

    async #finish(reason) {
        const { index, origin } = this.#run;
        this.#put(false);
        returnFocus(origin);
        const state = reason === "done" ? "finished" : LEFT.has(reason) ? "closed" : "stopped";
        this.#ended = state;
        const props = this.#props;
        const event = { ...this.#payload(index), reason: state === "closed" || reason === "page" ? reason : state };
        // a finished tour stays finished, also when the reader looks at it again and closes it
        const before = state === "closed" ? await this.#store.read() : null;
        const isFinished = before?.state === "finished" && isCurrent(before, props.version);
        if (state !== "stopped" && !isFinished) await this.#store.write({ version: props.version, state, step: index, name: this.#steps[index]?.name, at: Date.now() });
        tell("ended", { id: this.#id, state });
        callEndpoint(state === "finished" ? props.onFinish : props.onClose, event);
    }

    /** Ends the window because of the reader or a script, and tells the app why. */
    #leave(reason) {
        if (!this.#run) return;
        this.#run.reason = reason;
        // before its first window there is nothing driver.js could end
        if (this.#run.driver.isActive()) this.#run.driver.destroy();
        else this.#finish(reason);
    }

    /** The reader went to another page on their own, such as with the browser's back button. */
    #leaveOtherPage() {
        if (this.#run && !isOnPage(this.#steps[this.#run.index]?.page)) this.#leave("page");
    }

    /** Leads to the page of a step; the tour goes on there, in this component or in the one on that page. */
    #travel(index, isNew) {
        const { page } = this.#steps[index];
        saveJourney(this.#props, index, isNew);
        if (this.#run) this.#put(true);
        setTimeout(() => {
            if (!isOnPage(page)) openPage(page);
            setTimeout(() => this.#arrive(), 0);
            setTimeout(() => this.#getLost(index), ARRIVED);
        }, OWN_WAY);
    }

    /** Ends a tour whose next page has no component to go on with. */
    #getLost(index) {
        if (readJourney(this.#props)?.index !== index) return;
        endJourney(this.#props);
        console.warn(`New-UDTour: the tour "${this.#id}" went to -Page "${this.#steps[index]?.page}", where no New-UDTour with this -Id came within ${ARRIVED / 1000} seconds.`);
        callEndpoint(this.#props.onClose, { ...this.#payload(index), reason: "page" });
    }

    /** Goes on with a tour that was on its way to this page. */
    #arrive() {
        const { index, isNew } = readJourney(this.#props, currentPage()) ?? {};
        if (index === undefined || this.#isGone || this.#run || !this.#steps[index] || !isOnPage(this.#steps[index].page)) return false;
        endJourney(this.#props);
        this.#start(index, !isNew);
        return true;
    }

    /** Moves to a step: its page first, then its -OnEnter, which may open what the step points at. */
    async #go(index, move) {
        const step = this.#steps[index];
        if (step && !isOnPage(step.page)) {
            this.#travel(index);
            return;
        }
        const run = this.#run;
        if (step?.onEnter) await whileBusy(run, () => callEndpoint(this.#props[step.onEnter], this.#payload(index)));
        if (this.#run === run) move(run.driver);
    }

    /** The reader goes on: a wrong value or -OnCheck keeps them on the step. */
    async #next() {
        const run = this.#run;
        if (!run || run.busy) return;
        const { index } = run;
        const step = this.#steps[index];
        // without its element, a step has no value: driver.js then has an empty stand-in, which no check could accept
        const target = run.driver.getActiveElement();
        // an instruction holds the reader until the action is done. The app may then change the field, such as clear
        // it: only what the reader entered counts
        const isAsked = !run.isMissing && (run.isReady || !step?.instruction || run.entered === valueOf(target));
        if (isAsked && isWrong(target, step) && canCorrect(target, { interaction: step.interaction ?? this.#props.interaction })) {
            this.#wrong(step, true);
            return;
        }
        if (step?.onCheck && !run.isMissing) {
            run.isLedOn = false;
            const verdict = await whileBusy(run, () => askCheck(run.driver, this.#props[step.onCheck], this.#payload(index)));
            if (this.#run !== run || run.index !== index) return;
            if (!verdict.ok && !run.isLedOn) {
                this.#nudge(verdict.failed ? this.#labels.checkFailed : (verdict.message ?? step.feedback));
                return;
            }
        }
        await this.#forward();
    }

    /** To the next step, without a check: also for a script that leads on, which overrules a check that still runs. */
    async #forward() {
        const run = this.#run;
        if (run?.busy) run.isLedOn = true;
        else if (run) await this.#go(run.index + 1, (driver) => driver.moveNext());
    }

    #previous() {
        const run = this.#run;
        if (run && !run.busy) this.#go(run.index - 1, (driver) => driver.movePrevious());
    }

    /** Tells the reader what to do in a step and follows it, unless nothing is left to do. */
    #ask(target, step, popover) {
        const run = this.#run;
        const buttons = step.buttons ?? this.#props.buttons;
        run.isMissing = Boolean(step.element) && !target;
        offerNext(popover, buttons, run.isMissing);
        run.isReady = isReady(target, step, { wasDone: run.done.has(run.index), buttons });
        // driver.js holds the reader back as long as there is an instruction
        if (step.instruction) popover.instruction = run.isReady ? undefined : asHtml(step.instruction);
        run.entered = null;
        if (!target) return;
        const { signal } = run.step;
        // PSU may draw the element anew during the step
        const current = () => (target.isConnected ? target : (run.driver.getActiveElement() ?? target));
        const keep = () => {
            if (!signal.aborted) run.entered = valueOf(current());
        };
        const onInput = (event) => {
            if (!current().contains(event.target)) return;
            keep();
            // a field may rewrite what was typed, such as with a mask
            setTimeout(keep);
        };
        document.addEventListener("input", onInput, { signal, capture: true });
        watchSilent(current, step, signal, { done: () => (keep(), run.driver.advance()), onWrong: () => (keep(), this.#wrong(step, true)) });
    }

    /** What the tour does at each turn of driver.js. */
    #events() {
        return {
            onHighlightStarted: (target, { popover }, { index }) => {
                const run = this.#run;
                const step = this.#steps[index];
                run.step?.abort();
                run.step = new AbortController();
                if (index > run.index && !run.isMissing) run.done.add(run.index);
                run.index = index;
                run.page = currentPage();
                this.#ask(target, step, popover);
                callEndpoint(this.#props.onStep, this.#payload(index));
            },
            onHighlighted: drawRing,
            onNextClick: () => void this.#next(),
            onPrevClick: () => this.#previous(),
            onDestroyed: (_element, _step, { reason }) => {
                if (this.#run) this.#finish(this.#run.reason ?? reason);
            }
        };
    }

    /** Starts at a step; a tour that goes on after a page change does not start anew for the app. */
    #start(index = 0, isGoingOn = false) {
        if (this.#isGone || !this.#steps.length) return;
        if (this.#run) this.#put(true);
        stopRunning();
        if (!isOnPage(this.#steps[index].page)) {
            this.#travel(index, !isGoingOn);
            return;
        }
        const props = this.#props;
        const driver = library().driver(tourOptions({ element: this.#place.element(), props, labels: this.#labels, showContent: this.#place.showContent, onWrong: (step, isValue) => this.#wrong(step, isValue) }, this.#events()));
        const away = new AbortController();
        this.#run = { driver, index, page: currentPage(), origin: document.activeElement, away, step: null, busy: false, done: new Set(), isMissing: false, isReady: false, entered: null, isLedOn: false, reason: null };
        this.#ended = null;
        library().active = this.#id;
        onEscape(away.signal, () => {
            if (props.noClose || props.noKeyboard) return false;
            this.#leave("escape");
            return true;
        });
        window.addEventListener("popstate", () => setTimeout(() => this.#leaveOtherPage(), 0), { signal: away.signal });
        if (!isGoingOn) callEndpoint(props.onStart, this.#payload(index));
        this.#go(index, (d) => d.drive(index));
        followElement(driver, away.signal);
    }

    async #startByItself() {
        const index = firstStep(await this.#store.read(), this.#props);
        if (index < 0) return;
        if (![0, index].some((at) => isOnPage(this.#steps[at]?.page))) {
            this.#waitForPage();
            return;
        }
        await new Promise((resolve) => setTimeout(resolve, this.#props.autoStartDelay ?? 0));
        if (this.#isGone || this.#run) return;
        if (library().active === null) {
            this.#start(index);
            return;
        }
        // one tour at a time: this one waits for the other to end
        const stop = onSignal("ended", () => {
            stop();
            this.#startByItself();
        });
    }

    /** A reader who came for another page stays there: the tour starts by itself once they open one of its own. */
    #waitForPage() {
        const page = currentPage();
        const stop = watchPage(() => {
            if (!this.#isGone && page === currentPage()) return;
            stop();
            if (!this.#isGone) this.#startByItself();
        });
    }

    #commands = {
        start: ({ step }) => {
            const index = step ? this.#steps.findIndex(({ name }) => name === step) : 0;
            // a second click while the first window is on its way
            if (this.#run && !this.#run.driver.isActive() && this.#run.index === index) return;
            if (index < 0) console.warn(`Start-UDTour: the tour "${this.#id}" has no step "${step}".`);
            else this.#start(index);
        },
        stop: () => this.#leave("stopped"),
        next: ({ from }) => {
            if (from && !this.#steps.some(({ name }) => name === from)) console.warn(`Step-UDTour: the tour "${this.#id}" has no step "${from}".`);
            if (!from || this.#steps[this.#run?.index]?.name === from) this.#forward();
        },
        nudge: ({ text }) => this.#nudge(text),
        reset: async () => {
            this.#ended = null;
            endJourney(this.#props);
            await this.#store.write(null);
        }
    };

    moved() {
        this.#leaveOtherPage();
        if (!this.#run && this.#openedOn !== currentPage()) this.open();
    }

    /** When PSU builds the page anew, such as after a late Invoke-UDRedirect to it, the tour goes on in the next component. */
    destroy() {
        this.#isGone = true;
        if (!this.#run) return;
        saveRebuild(this.#props, this.#run.index, this.#run.page);
        this.#put(true);
    }

    run(command) {
        return this.#commands[command.action]?.(command);
    }

    /** The answer to Get-UDElement. */
    read() {
        const index = this.#run?.index ?? null;
        const { step, count } = this.#payload(index);
        return { id: this.#id, active: Boolean(this.#run), step, index, count, state: this.#run ? "running" : this.#ended };
    }
}

export function createTour(place) {
    const { id } = place.props();
    const tour = new Tour(place);
    tour.open();
    const stop = onSignal("start", (detail) => {
        if (detail.id !== id) return false;
        // whoever asked puts its own window away first
        queueMicrotask(() => tour.run({ action: "start" }));
        return true;
    });
    return {
        run: (command) => tour.run(command),
        read: () => tour.read(),
        moved: () => tour.moved(),
        destroy() {
            stop();
            tour.destroy();
        }
    };
}
