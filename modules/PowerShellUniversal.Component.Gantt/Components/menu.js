import { defaultMenuOptions } from "@svar-ui/react-gantt";
import { KINDS } from "./tasks.js";

/*
 * The context menu: SVAR's own, with the module's labels, and only what the app's handlers can save. An option of SVAR that the module does not know is not shown.
 */

// SVAR's option → its label and the handler it needs
const OPTIONS = {
    "add-task": ["add", "onCreate"], "add-task:child": ["addChild", "onCreate"], "add-task:before": ["addBefore", "onCreate"], "add-task:after": ["addAfter", "onCreate"],
    "convert-task": ["convert", "onChange"], "edit-task": ["edit", "form"],
    "cut-task": ["cut", "onChange"], "copy-task": ["copy", "onCreate"], "paste-task": ["paste", "paste"],
    "move-task": ["move", "onChange"], "move-task:up": ["moveUp", "onChange"], "move-task:down": ["moveDown", "onChange"],
    "indent-task:add": ["indent", "onChange"], "indent-task:remove": ["outdent", "onChange"], "delete-task": ["delete", "onDelete"]
};

/**
 * SVAR's menu options with the module's labels.
 * @param {Record<string, string>} labels
 * @param {(need: string) => boolean} can whether a handler (onChange, onCreate, onDelete), the edit form (form) or pasting (paste) is there
 */
export function menuOptions(labels, can) {
    const pick = (options) => options.flatMap((o) => {
        const [label, need] = OPTIONS[o.id] ?? [];
        if (!label || !can(need)) return [];
        // a task with tasks below it stays what it is
        if (o.id === "convert-task") return [{ ...o, text: labels[label], isHidden: (task) => Boolean(task?.lazy || task?.data?.length), data: KINDS.map((kind) => ({ ...o.dataFactory({ id: kind, label: kind }), text: labels[kind] })) }];
        return [{ ...o, text: labels[label], subtext: o.id === "delete-task" ? undefined : o.subtext, ...(o.data ? { data: pick(o.data) } : {}) }];
    });
    // no separators at the ends where options are left out
    return pick(defaultMenuOptions);
}
