import React, { useEffect, useId, useRef, useState } from "react";
import Dialog from "./Dialog";
import Icon from "./Icon";
import { isDay } from "./dates.js";
import { LINK_NAMES } from "./labels.js";
import { KINDS } from "./tasks.js";

/*
 * The form of a task, for a new one and for one the reader edits. SVAR's own form cannot be used with
 * the keyboard (its dates open with a pointer only) and does not hold the focus; this one is the
 * browser's dialog with the browser's fields.
 * @param {{form: object, types: object[], labels: Record<string, string>, onSave: (values: object) => Promise<boolean> | void, onClose: () => void}} props
 *   form: the values to start with, `isNew`, `summed` for a task with tasks below it (its dates come from
 *   them); a new one `parents` to choose from; with -OnLinkChange `links` and the `others` a dependency may name
 */
function Field({ label, error, children }) {
    const id = useId();
    return (
        <div className="udgt-field">
            <label htmlFor={id}>{label}</label>
            {children({ id, "aria-invalid": error ? true : undefined, "aria-describedby": error ? `${id}-error` : undefined })}
            {error && <p id={`${id}-error`} className="udgt-field-error" role="alert">{error}</p>}
        </div>
    );
}

function Select({ options, ...rest }) {
    return <select className="udgt-input" {...rest}>{options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select>;
}

/** The tasks this one depends on: the kind of each, a button to remove it, and a list to add one. */
function Links({ links, others, labels, onLinks }) {
    const kinds = Object.entries(LINK_NAMES).map(([type, key]) => [type, labels[key]]);
    const free = others.filter((o) => !links.some((l) => l.source === o.id));
    return (
        <fieldset className="udgt-field udgt-links">
            <legend>{labels.dependsOn}</legend>
            {links.map((l) => (
                <div key={l.source} className="udgt-link-row">
                    <span>{l.text}</span>
                    <Select aria-label={`${labels.dependsOn}: ${l.text}`} value={l.type} options={kinds} onChange={(e) => onLinks(links.map((x) => (x === l ? { ...l, type: e.target.value } : x)))} />
                    <button type="button" className="udgt-button udgt-icon-only" aria-label={`${labels.remove}: ${l.text}`} data-tip={labels.remove} onClick={() => onLinks(links.filter((x) => x !== l))}><Icon name="x" /></button>
                </div>
            ))}
            {free.length > 0 && <Select aria-label={labels.addLink} value="" options={[["", labels.addLink], ...free.map((o) => [o.id, o.text])]}
                onChange={(e) => onLinks([...links, { source: e.target.value, text: free.find((o) => o.id === e.target.value).text, type: "e2s" }])} />}
        </fieldset>
    );
}

/** The question before the form closes with changes, in place of its buttons. */
function Leave({ labels, onStay, onLeave }) {
    const id = useId();
    return (
        <div className="udgt-actions" role="group" aria-labelledby={id}>
            <span id={id} className="udgt-leave">{labels.discard}</span>
            <button type="button" className="udgt-button udgt-button-danger" onClick={onLeave}>{labels.discardYes}</button>
            <button type="button" className="udgt-button" autoFocus onClick={onStay}>{labels.discardNo}</button>
        </div>
    );
}

export default function TaskForm({ form, types, labels, onSave, onClose }) {
    const id = useId();
    const [values, setValues] = useState(form);
    const [problem, setProblem] = useState({});
    const [saving, setSaving] = useState(false);
    const [leaving, setLeaving] = useState(false);
    const back = useRef(null);
    // Cancel and Escape: at once without a change, else after a question; Escape there goes on editing
    const leave = () => {
        if (JSON.stringify(values) === JSON.stringify(form)) {
            onClose();
            return;
        }
        if (!leaving) back.current = document.activeElement;
        setLeaving(!leaving);
    };
    // the reader goes on editing: to the field they were in; Cancel is a new button then
    useEffect(() => {
        if (leaving || !back.current) return;
        (back.current.isConnected ? back.current : back.current.ownerDocument.getElementById(`${id}-cancel`))?.focus();
    }, [leaving, id]);
    const set = (part) => setValues((v) => ({ ...v, ...part }));
    const milestone = values.kind === "milestone";
    // a task of whole days keeps them, one with a time of day keeps its times
    const dateType = isDay(form.start) ? "date" : "datetime-local";
    const date = (name, label) => (
        <Field label={label} error={problem[name]}>
            {(field) => <input {...field} className="udgt-input" type={dateType} value={values[name] ?? ""} onChange={(e) => set({ [name]: e.target.value })} />}
        </Field>
    );
    const check = () => {
        const end = milestone ? null : values.end;
        return {
            ...(values.title.trim() ? {} : { title: labels.required }),
            ...(form.summed || values.start ? {} : { start: labels.required }),
            ...(form.summed || milestone || end ? {} : { end: labels.required }),
            ...(!form.summed && end && values.start && end < values.start ? { end: labels.endBeforeStart } : {})
        };
    };
    const submit = (e) => {
        e.preventDefault();
        const found = check();
        setProblem(found);
        if (Object.keys(found).length || saving) return;
        setSaving(true);
        // a new task keeps the form until its script has run, so a failure loses no input
        Promise.resolve(onSave({ ...values, title: values.title.trim(), end: milestone ? null : values.end })).then((saved) => {
            if (saved !== false) {
                onClose();
                return;
            }
            setSaving(false);
            setProblem({ form: labels.createFailed });
        });
    };
    return (
        <Dialog className="udgt-form" aria-labelledby={id} onClose={leave}>
            <form onSubmit={submit} noValidate>
                <h3 id={id} className="udgt-dialog-title">{form.isNew ? labels.newTask : labels.editTask}</h3>
                <Field label={labels.title} error={problem.title}>
                    {(field) => <input {...field} className="udgt-input" type="text" autoFocus value={values.title} onChange={(e) => set({ title: e.target.value })} />}
                </Field>
                <div className="udgt-field-pair">
                    {types.length > 0 && <Field label={labels.type}>
                        {(field) => <Select {...field} value={values.type} options={[...(types.some((t) => t.name === values.type) ? [] : [[values.type, values.type]]), ...types.map((t) => [t.name, t.label])]} onChange={(e) => set({ type: e.target.value })} />}
                    </Field>}
                    {!form.summed && <Field label={labels.kind}>
                        {(field) => <Select {...field} value={values.kind} options={KINDS.map((k) => [k, labels[k]])} onChange={(e) => set({ kind: e.target.value, end: values.end || values.start })} />}
                    </Field>}
                </div>
                {!form.summed && <div className="udgt-field-pair">
                    {date("start", labels.start)}
                    {!milestone && date("end", labels.end)}
                </div>}
                {form.parents?.length > 0 && <Field label={labels.parent}>
                    {(field) => <Select {...field} value={values.below} options={[["", labels.noParent], ...form.parents.map((o) => [o.id, o.text])]} onChange={(e) => set({ below: e.target.value })} />}
                </Field>}
                {!form.isNew && !milestone && <Field label={`${labels.progress} (%)`}>
                    {(field) => <input {...field} className="udgt-input" type="number" min="0" max="100" placeholder={values.kind === "summary" ? labels.calculated : undefined} value={values.progress} onChange={(e) => set({ progress: e.target.value })} />}
                </Field>}
                {form.links && <Links links={values.links} others={form.others} labels={labels} onLinks={(links) => set({ links })} />}
                {problem.form && <p className="udgt-field-error" role="alert">{problem.form}</p>}
                {leaving ? <Leave labels={labels} onStay={() => setLeaving(false)} onLeave={onClose} /> : <div className="udgt-actions">
                    <button type="button" id={`${id}-cancel`} className="udgt-button" onClick={leave}>{labels.cancel}</button>
                    <button type="submit" className="udgt-button udgt-button-primary" aria-disabled={saving || undefined}>{form.isNew ? labels.add : labels.save}</button>
                </div>}
            </form>
        </Dialog>
    );
}
