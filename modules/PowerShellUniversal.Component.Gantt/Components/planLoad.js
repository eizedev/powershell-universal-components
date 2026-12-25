import { answerRows, isError, notRun, parseAnswer } from "../../../shared/js/answer.js";
import { taskPayload } from "./tasks.js";

/** -LoadChildren: the rows below a branch the reader opened, asked once; a failed branch asks again. */
export function loading({ latest, api, task: taskOf, read, remember, quietly, summarise }) {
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
        Promise.resolve(props.loadChildren(taskPayload(task))).then((answer) => {
            const parsed = parseAnswer(answer);
            if (isError(parsed) || notRun(parsed)) {
                failed();
                return;
            }
            if (!api()?.getTask(id)) return;
            latest.current.say("");
            const rows = answerRows(answer);
            const tasks = latest.current.convert(rows).map((t) => ({ ...t, parent: t.parent || id }));
            quietly("provide-data", { id, data: { tasks, links: latest.current.convertLinks(rows, [...read().tasks, ...tasks]) } });
            remember();
            summarise();
            latest.current.changed(taskOf);
        }, failed);
    };
    return { listen: (svar) => svar.on("request-data", load) };
}
