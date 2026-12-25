import { answerRows, isError, notRun, parseAnswer } from "../../../shared/js/answer.js";
import { taskPayload } from "./tasks.js";

/**
 * -LoadChildren: the rows below a branch the reader opened, asked once; a failed branch asks again. The
 * question waits for the end of a save, and so does the answer: the plan to go back to does not have the rows.
 * An answer from before a save is asked for once more. New rows ask for an open branch again: then only the
 * last answer counts, however late the one before it comes.
 */
export function loading({ latest, api, task: taskOf, read, remember, quietly, derive, idle, begun, open, loaded }) {
    // how often each branch was asked for
    const asked = new Map();
    const load = ({ id }) => {
        const { props, say, text } = latest.current;
        const task = api().getTask(id);
        if (typeof props.loadChildren !== "function" || !task) return;
        say(text("loading"));
        const question = (asked.get(id) ?? 0) + 1;
        asked.set(id, question);
        const gone = () => asked.get(id) !== question || !api()?.getTask(id);
        let before;
        const failed = () => {
            if (gone()) return;
            latest.current.say(text("loadFailed"));
            // closed again, so opening it asks again
            quietly("open-task", { id, mode: false });
        };
        idle().then(() => {
            before = begun();
            return gone() ? null : latest.current.props.loadChildren(taskPayload(task));
        }).then((answer) => idle().then(() => {
            if (gone()) return;
            if (begun() !== before) {
                load({ id });
                return;
            }
            const parsed = parseAnswer(answer);
            if (isError(parsed) || notRun(parsed)) {
                failed();
                return;
            }
            latest.current.say((now) => (now === text("loading") ? "" : now));
            const tasks = latest.current.convert(answerRows(answer)).map((t) => ({ ...t, parent: t.parent || id }));
            quietly("provide-data", { id, data: { tasks, links: latest.current.linksInto([...read().tasks, ...tasks], tasks) } });
            // a plan taken back meanwhile closed it
            if (open.get(id) !== false && !api().getTask(id).open) quietly("open-task", { id, mode: true });
            remember();
            derive();
            latest.current.changed(taskOf);
            loaded();
        }), () => idle().then(failed));
    };
    return { listen: (svar) => svar.on("request-data", load) };
}
