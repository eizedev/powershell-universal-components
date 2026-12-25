import { callEndpoint } from "../../../shared/js/endpointAnswer.js";
import { labelsOf } from "./labels.js";
import { LEFT, onEscape } from "./leave.js";
import { library } from "./library.js";
import { currentPage, isOnPage, openPage } from "./pages.js";
import { onSignal, signal } from "./signals.js";
import { watchSilent } from "./steps.js";
import { endJourney, firstStep, readJourney, saveJourney, saveRebuild, storeOf } from "./storage.js";
import { valueOf } from "./target.js";
import { asHtml } from "./text.js";
import { tourOptions } from "./tourOptions.js";
import { verdictOf } from "./verdict.js";

/*
 * One tour, from its first step to its end. It lives beside the React component and not in it: PSU mounts
 * the component again while the tour runs (a modal opens, the theme changes), and the tour has to stay.
 */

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

class Tour {
    #id;
    // the component on the page: its props, its element and its place for PSU components
    #place = null;
    #attached = false;
    #leaving = 0;
    // the tour while it runs: { driver, index, page, origin, away, step, busy, reason }
    #run = null;
    #ended = null;

    constructor(id) {
        this.#id = id;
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

    #wrong(step) {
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
        if (state !== "stopped") await this.#store.write({ version: props.version, state, step: index, at: Date.now() });
        signal("ended", { id: this.#id, state });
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
        saveJourney(this.#id, index, isNew);
        if (this.#run) this.#put(true);
        setTimeout(() => {
            if (!isOnPage(page)) openPage(page);
            setTimeout(() => this.#arrive(), 0);
            setTimeout(() => {
                if (readJourney(this.#id)?.index === index) console.warn(`New-UDTour: the tour "${this.#id}" went to -Page "${page}", which has no New-UDTour with this -Id.`);
            }, ARRIVED);
        }, OWN_WAY);
    }

    /** Goes on with a tour that was on its way to this page. */
    #arrive() {
        const { index, isNew } = readJourney(this.#id, currentPage()) ?? {};
        if (index === undefined || !this.#attached || this.#run || !this.#steps[index] || !isOnPage(this.#steps[index].page)) return false;
        endJourney(this.#id);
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

    async #next() {
        const run = this.#run;
        if (!run || run.busy) return;
        const { index } = run;
        const step = this.#steps[index];
        if (step?.onCheck) {
            const verdict = await whileBusy(run, () => askCheck(run.driver, this.#props[step.onCheck], this.#payload(index)));
            if (this.#run !== run || run.index !== index) return;
            if (!verdict.ok) {
                this.#nudge(verdict.failed ? this.#labels.checkFailed : (verdict.message ?? step.feedback));
                return;
            }
        }
        await this.#go(index + 1, (driver) => driver.moveNext());
    }

    #previous() {
        const run = this.#run;
        if (run && !run.busy) this.#go(run.index - 1, (driver) => driver.movePrevious());
    }

    /** What the tour does at each turn of driver.js. */
    #events() {
        return {
            onHighlightStarted: (target, _step, { index }) => {
                const run = this.#run;
                const step = this.#steps[index];
                run.step?.abort();
                run.step = new AbortController();
                run.index = index;
                run.page = currentPage();
                if (target) watchSilent(target, step, run.step.signal, { done: () => run.driver.advance(), onWrong: () => this.#wrong(step) });
                callEndpoint(this.#props.onStep, this.#payload(index));
            },
            onNextClick: () => void this.#next(),
            onPrevClick: () => this.#previous(),
            onDestroyed: (_element, _step, { reason }) => {
                if (this.#run) this.#finish(this.#run.reason ?? reason);
            }
        };
    }

    /** Starts at a step; a tour that goes on after a page change does not start anew for the app. */
    #start(index = 0, isGoingOn = false) {
        if (!this.#attached || !this.#steps.length) return;
        if (this.#run) this.#put(true);
        if (!isOnPage(this.#steps[index].page)) {
            this.#travel(index, !isGoingOn);
            return;
        }
        const props = this.#props;
        const driver = library().driver(tourOptions({ place: this.#place, props, labels: this.#labels, onWrong: (step) => this.#wrong(step) }, this.#events()));
        const away = new AbortController();
        this.#run = { driver, index, page: currentPage(), origin: document.activeElement, away, step: null, busy: false, reason: null };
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
    }

    async #startByItself() {
        const index = firstStep(await this.#store.read(), this.#props, this.#steps.length);
        if (index < 0) return;
        await new Promise((resolve) => setTimeout(resolve, this.#props.autoStartDelay ?? 0));
        if (!this.#attached || this.#run) return;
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

    #commands = {
        start: ({ step }) => {
            const index = step ? this.#steps.findIndex(({ name }) => name === step) : 0;
            if (index < 0) console.warn(`Start-UDTour: the tour "${this.#id}" has no step "${step}".`);
            else this.#start(index);
        },
        stop: () => this.#leave("stopped"),
        next: ({ from }) => {
            if (from && !this.#steps.some(({ name }) => name === from)) console.warn(`Step-UDTour: the tour "${this.#id}" has no step "${from}".`);
            if (!from || this.#steps[this.#run?.index]?.name === from) this.#next();
        },
        nudge: ({ text }) => this.#nudge(text),
        reset: async () => {
            this.#ended = null;
            endJourney(this.#id);
            await this.#store.write(null);
        }
    };

    /** The component is on the page, for the first time or again. */
    attach(place) {
        this.#place = place;
        clearTimeout(this.#leaving);
        if (this.#attached) {
            this.#leaveOtherPage();
            return;
        }
        this.#attached = true;
        if (!this.#arrive() && this.#props.autoStart) this.#startByItself();
    }

    /**
     * The component left. When PSU only mounts it again, it is back in the same task. When PSU builds the
     * page anew, such as after a late Invoke-UDRedirect to it, it is back a little later and goes on.
     */
    detach() {
        this.#leaving = setTimeout(() => {
            this.#attached = false;
            if (!this.#run) return;
            saveRebuild(this.#id, this.#run.index, this.#run.page);
            this.#put(true);
        }, 0);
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

/** The tour of a component: the one a component before it left running, or a new one. */
export function openTour(context) {
    const { id } = context.props();
    const { tours } = library();
    if (!tours.has(id)) tours.set(id, new Tour(id));
    const tour = tours.get(id);
    tour.attach(context);
    const stop = onSignal("start", (detail) => {
        if (detail.id !== id) return false;
        // whoever asked puts its own window away first
        queueMicrotask(() => tour.run({ action: "start" }));
        return true;
    });
    return {
        run: (command) => tour.run(command),
        read: () => tour.read(),
        destroy() {
            stop();
            tour.detach();
        }
    };
}
