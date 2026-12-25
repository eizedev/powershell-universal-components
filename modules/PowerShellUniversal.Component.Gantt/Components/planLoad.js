import { answerRows, isError, notRun, parseAnswer } from "../../../shared/js/answer.js";
import { taskPayload } from "./tasks.js";

/**
 * -LoadChildren: the rows below a branch the reader opened, asked once; a failed branch asks again. While a
 * change is saved they wait for its end: the plan to go back to does not have them.
 */
export function loading({ latest, api, task: taskOf, read, remember, quietly, derive, idle, open }) {
    const load = ({ id }) => {
        const { props, say, text } = latest.current;
        const task = api().getTask(id);
        if (typeof props.loadChildren !== "function" || !task) return;
        say(text("loading"));
        const failed = () => {
            if (!api()?.getTask(id)) return;
            latest.current.say(text("loadFailed"));
            // closed again, so opening it asks again
            quietly("open-task", { id, mode: false });
        };
        Promise.resolve(props.loadChildren(taskPayload(task))).then((answer) => idle().then(() => {
            const parsed = parseAnswer(answer);
            if (isError(parsed) || notRun(parsed)) {
                failed();
                return;
            }
            if (!api()?.getTask(id)) return;
            latest.current.say((now) => (now === text("loading") ? "" : now));
            const rows = answerRows(answer);
            const tasks = latest.current.convert(rows).map((t) => ({ ...t, parent: t.parent || id }));
            quietly("provide-data", { id, data: { tasks, links: latest.current.convertLinks(rows, [...read().tasks, ...tasks]) } });
            // a plan taken back meanwhile closed it
            if (open.get(id) !== false && !api().getTask(id).open) quietly("open-task", { id, mode: true });
            remember();
            derive();
            latest.current.changed(taskOf);
        }), () => idle().then(failed));
    };
    return { listen: (svar) => svar.on("request-data", load) };
}
