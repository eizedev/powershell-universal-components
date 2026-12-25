import { defaultMenuOptions, getEditorItems } from "@svar-ui/react-gantt";

/*
 * The context menu and the edit form: SVAR's own, with the module's labels, and only what the app's
 * handlers can save. An option of SVAR that the module does not know is not shown.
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
        if (o.id === "convert-task") return [{ ...o, text: labels[label], data: ["task", "summary", "milestone"].map((kind) => ({ ...o.dataFactory({ id: kind, label: kind }), text: labels[kind] })) }];
        return [{ ...o, text: labels[label], ...(o.data ? { data: pick(o.data) } : {}) }];
    });
    // no separators at the ends where options are left out
    return pick(defaultMenuOptions);
}

const FIELDS = { text: "title", start: "start", end: "end", progress: "progress" };

/**
 * The fields of the edit form: title, type (with -Types), start, end, progress, and the dependencies where
 * -OnLinkChange saves them. With `hours` the dates take a time of day.
 */
export function editorItems(labels, types, withLinks, hours) {
    // the dates without a format: SVAR then takes the locale's (words.js)
    const config = { text: { placeholder: labels.title }, start: { time: hours }, end: { time: hours }, progress: { min: 0, max: 100 } };
    const items = getEditorItems().filter((i) => FIELDS[i.key] || (withLinks && i.key === "links"))
        .map((i) => ({ ...i, batch: undefined, label: labels[FIELDS[i.key]] ?? "", config: config[i.key], required: i.key === "text" }));
    if (types.length) items.splice(1, 0, { key: "category", comp: "select", label: labels.type, options: types.map((t) => ({ id: t.name, label: t.label })) });
    return items;
}

/** The form's bar: Cancel and Save. Deleting is in the panel and the menu, with its question. */
export function editorBar(labels) {
    return { items: [{ comp: "button", type: "secondary", text: labels.cancel, id: "close" }, { comp: "spacer" }, { comp: "button", type: "primary", text: labels.save, id: "save" }] };
}
