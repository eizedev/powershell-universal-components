import { isFailure, notRun, parseAnswer } from "../../../shared/js/endpointAnswer.js";

/*
 * How the reader's changes reach the app's handlers (plan.js): one save at a time. The chart shows a
 * change at once. Until its script has ended, no other one begins, so there is only one plan to go back to
 * when it fails. One action of the reader can be several steps (the form changes dependencies and the
 * task): their scripts run one after another, and the first that fails ends the save. PSU can mount the
 * chart again meanwhile (useRemount.js): the save goes over to the new chart.
 */
export function saving({ latest, settle, forget }) {
    // `open` until the reader's action is over: only then all its steps are known
    let running = null;
    let begun = 0;

    /** Calls a handler. @returns {Promise<"saved" | "failed" | "unknown">} unknown: no answer came, the script may have run */
    const call = ({ handler, payload }) => Promise.resolve(latest.current.props[handler](payload)).then((answer) => {
        const parsed = parseAnswer(answer);
        return isFailure(parsed) || notRun(parsed) ? "failed" : "saved";
    }, () => "unknown");

    const messageOf = ({ result, step }) => {
        const { props, text } = latest.current;
        if (result === "saved") return "";
        if (result === "failed") return step.message;
        // saved a second time, the task could be there twice
        if (step.handler === "onCreate") return text("createUnknown");
        return typeof props.loadTasks === "function" ? text("saveUnknown") : `${text("saveUnknown")} ${text("reloadPage")}`;
    };
    /** In the chart that is there now. */
    const ended = (save, outcome, message) => {
        running = null;
        const { result, step } = outcome;
        if (result !== "saved" && step.handler === "onCreate") forget();
        latest.current.ended({
            // the form shows its message itself
            before: result === "saved" ? null : step.before, message: save.form ? "" : message || (save.steps.find((s) => s.done)?.done ?? ""), unknown: result === "unknown",
            saved: result === "saved", created: result === "saved" ? save.steps.find((s) => s.handler === "onCreate")?.payload.title : undefined,
            deleted: result === "saved" && !save.form && save.steps.some((s) => s.handler === "onDelete" || s.payload.change === "delete")
        });
    };
    const start = (save) => {
        settle();
        save.open = false;
        if (!save.steps.length) {
            running = null;
            return "";
        }
        begun += 1;
        latest.current.began(save.since);
        return save.steps.reduce(
            (before, step) => before.then((outcome) => (outcome.result === "saved" ? call(step).then((result) => ({ result, step })) : outcome)),
            Promise.resolve({ result: "saved" })
        // rows the script sent before it ended are drawn first: they belong to this save, not to the next one
        ).then((outcome) => new Promise((drawn) => setTimeout(() => drawn(outcome), 0))).then((outcome) => {
            const message = messageOf(outcome);
            save.ended(save, outcome, message);
            return message;
        });
    };
    const begin = () => {
        if (running) return running;
        const save = { steps: [], open: true, since: Date.now(), ended };
        running = save;
        // a task's change is reported once the action is over (planEdits.js)
        save.done = new Promise((over) => setTimeout(over, 0)).then(() => start(save));
        return save;
    };
    /** Whether the reader may change something now; says why when not. */
    const allowed = () => {
        if (!running || running.open) return true;
        latest.current.refused();
        return false;
    };
    const idle = () => (running ? running.done.then(idle) : Promise.resolve());
    return {
        begin, allowed, idle,
        /** How many saves have begun. */
        begun: () => begun,
        /**
         * A change the chart shows already, or a wish it does not show.
         * @param {{handler: string, payload: object, message: string, done?: string, before: {tasks: object[], links: object[]} | null}} change
         *   `message` says that it failed, `done` what it changed, `before` is the plan to go back to then
         */
        step: (change) => { begin().steps.push(change); },
        /** Makes changes as the reader would. @returns {Promise<string>} what went wrong; empty when all of them are saved */
        run: (changes, form = false) => {
            if (!allowed()) return Promise.resolve(latest.current.text("savingWait"));
            const save = begin();
            save.form = form;
            changes();
            return save.done;
        },
        /** The save that runs, for the chart that takes this one's place; one without a step yet has nothing to save. */
        handOver: () => {
            const save = running;
            running = null;
            return save?.steps.length ? save : null;
        },
        adopt: (save) => {
            if (!save) return;
            running = save;
            save.ended = ended;
            latest.current.began(save.since);
        }
    };
}
