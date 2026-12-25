import { answerRows, isError, notRun, parseAnswer } from "../../../shared/js/answer.js";
import { drawnLinks, withBranch } from "./given.js";
import { createQuestions } from "./questions.js";
import { below, taskPayload } from "./tasks.js";

// the key of the whole plan; no task has an empty id
const PLAN = "";

/** The answer of a script; a failed one rejects, also when PSU reports the failure as an answer. */
const answerOf = (call) => Promise.resolve(call).then((answer) => {
    const parsed = parseAnswer(answer);
    if (isError(parsed) || notRun(parsed)) throw new Error("The script failed.");
    return answer;
});

/** What -LoadTasks and -LoadChildren bring into the plan (plan.js); when they are asked is in questions.js. */
export function loading({ latest, api, task: taskOf, read, remember, quietly, derive, fit, regive, idle, begun, open, loaded }) {
    const questions = createQuestions({ idle, begun });
    /** The roadmap has no branches to load into. */
    const branch = (id) => (latest.current.roadmap ? null : api()?.getTask(id));

    const loadTasks = () => {
        if (typeof latest.current.props.loadTasks !== "function") return;
        latest.current.loading("loading");
        questions.ask(PLAN, {
            ask: () => {
                const { props, sent } = latest.current;
                return answerOf(props.loadTasks({})).then((answer) => ({ answer, sent }));
            },
            show: ({ answer, sent }, last) => {
                latest.current.loading(last ? "" : "loading");
                latest.current.loaded(answerRows(answer), sent);
            },
            fail: () => latest.current.loading("loadFailed")
        });
    };
    const provide = (id, rows) => {
        // first: SVAR gets the plan again for it, as it is before the change
        latest.current.makeRoom(latest.current.convert(rows));
        const { now: before } = remember();
        const inside = new Set(below(before.tasks, id));
        // an older answer showed them
        before.tasks.filter((t) => t.parent === id).forEach((t) => quietly("delete-task", { id: t.id, sure: true }));
        const others = before.tasks.filter((t) => !inside.has(t.id));
        const there = new Set(others.map((t) => t.id));
        const tasks = latest.current.convert(rows).filter((t) => !there.has(t.id)).map((t) => ({ ...t, parent: t.parent || id }));
        const come = new Set(tasks.map((t) => t.id));
        regive((given) => withBranch(given, rows));
        const links = drawnLinks(read().given, [...others, ...tasks]).filter((l) => come.has(l.source) || come.has(l.target));
        quietly("provide-data", { id, data: { tasks, links } });
        // a plan taken back meanwhile closed it
        if (open.get(id) !== false && !api().getTask(id).open) quietly("open-task", { id, mode: true });
        fit(before);
    };
    const loadBranch = (id) => {
        if (typeof latest.current.props.loadChildren !== "function" || !branch(id)) return;
        const { text } = latest.current;
        latest.current.say(text("loading"));
        const over = () => latest.current.say((now) => (now === text("loading") ? "" : now));
        questions.ask(id, {
            ask: () => {
                if (branch(id)) return answerOf(latest.current.props.loadChildren(taskPayload(branch(id))));
                // deleted meanwhile, or another view is shown
                over();
                return null;
            },
            show: (answer, last) => {
                if (last) over();
                if (!branch(id)) return;
                const { selectedId } = latest.current;
                provide(id, answerRows(answer));
                if (selectedId && !api().getState().selected.includes(selectedId) && api().getTask(selectedId)) quietly("select-task", { id: selectedId });
                remember();
                derive();
                latest.current.changed(taskOf);
                loaded();
            },
            fail: () => {
                over();
                if (!branch(id)) return;
                latest.current.say(text("loadFailed"));
                // closed again, so opening it asks again
                quietly("open-task", { id, mode: false });
            }
        });
    };
    return {
        loadTasks,
        listen: (svar) => svar.on("request-data", ({ id }) => loadBranch(id)),
        /** The questions a chart that takes this one's place has to ask again; this one asks no more. */
        handOver: () => {
            const pending = questions.pending();
            questions.stop();
            return pending;
        },
        /** Those of the chart before: for the whole plan, or, once SVAR is there, for branches that show an older answer. */
        adopt: (pending, plan) => {
            if (plan && pending.includes(PLAN)) loadTasks();
            // a branch without its tasks loads when it opens (planBranches.js)
            if (!plan) pending.filter((key) => key !== PLAN && branch(key) && !branch(key).lazy).forEach(loadBranch);
        }
    };
}
