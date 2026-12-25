import { useMemo, useState } from "react";
import { EXPORT_FORMATS } from "./exportPlan.js";
import { useLink } from "./useLink.js";
import { useSaving } from "./useSaving.js";

const VIEWS = ["plan", "roadmap"];
export const HANDLERS = Object.freeze(["onChange", "onCreate", "onDelete", "onLinkChange"]);

const lower = (list) => (Array.isArray(list) ? list : []).map((v) => String(v).toLowerCase());

/*
 * What the reader chose: the view, search, type filter and selected task or dependency, and what the chart tells them:
 * the line over it (`message`), the panel's note after a delete (`notice`), the question before one, the task
 * form, and the save that runs.
 */
export function useReader(props, root) {
    const views = useMemo(() => {
        const given = lower(props.views).filter((v) => VIEWS.includes(v));
        return given.length ? given : ["plan"];
    }, [props.views]);
    const [view, setView] = useState(() => (views.includes(String(props.view).toLowerCase()) ? String(props.view).toLowerCase() : views[0]));
    const [query, setQuery] = useState("");
    const [hidden, setHidden] = useState(() => new Set());
    const [selected, setSelected] = useState(null);
    const [message, setMessage] = useState("");
    const [notice, setNotice] = useState("");
    const [question, setQuestion] = useState(null);
    const [form, setForm] = useState(null);
    const saving = useSaving();
    const link = useLink(root);
    const toggle = (name) => setHidden((h) => {
        const next = new Set(h);
        if (!next.delete(name.toLowerCase())) next.add(name.toLowerCase());
        return next;
    });
    return {
        views, view, setView, query, setQuery, needle: query.trim().toLowerCase(), hidden, setHidden, toggle,
        selected, setSelected, link, message, setMessage, notice, setNotice, question, setQuestion, form, setForm, saving,
        formats: lower(props.export).filter((f) => EXPORT_FORMATS.includes(f))
    };
}

/** Which edits the chart offers: those with a handler, none in the roadmap. */
export function useAbilities(props, roadmap) {
    const [onChange, onCreate, onDelete, onLinkChange] = HANDLERS.map((h) => !roadmap && typeof props[h] === "function");
    return useMemo(() => ({ onChange, onCreate, onDelete, onLinkChange }), [onChange, onCreate, onDelete, onLinkChange]);
}
