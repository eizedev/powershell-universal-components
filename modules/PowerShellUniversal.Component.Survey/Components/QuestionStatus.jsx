import React, { useContext, useEffect, useRef } from "react";
import { FormContext } from "./formContext.js";
import { fill } from "./labels.js";
import { statusId } from "./elementIds.js";

/** The line under a field: what its list does, or a picture that was left out; null for nothing. */
function lineOf(form, question) {
    const notice = form.notices.get(question.name);
    if (notice) return { text: notice, isError: true };
    const list = form.statusOf(question);
    if (!list) return null;
    if (list.address) return { text: fill(form.labels.notAllowed, { address: list.address }), isError: true };
    // trying again cannot work there
    if (list.state === "failed" && list.isPageGone) return { text: form.labels.pageGone, isError: true };
    if (list.state === "failed") return { text: form.labels.listFailed, isError: true, canRetry: true };
    return { text: form.labels[list.state], isLoading: list.state === "loading" };
}

/**
 * Ties the line to the field's control, beside the description or the error SurveyJS names there. After
 * every render: SurveyJS writes the attribute anew when one of those comes or goes, and draws this wrapper
 * with it.
 */
function useDescription(line, id, isShown) {
    useEffect(() => {
        // the element SurveyJS gives its names and states for screen readers
        const control = line.current?.parentElement?.querySelector("[aria-required]");
        if (!control) return;
        const others = (control.getAttribute("aria-describedby") ?? "").split(/\s+/).filter((other) => other && other !== id);
        const all = isShown ? [...others, id] : others;
        if (all.length) control.setAttribute("aria-describedby", all.join(" "));
        else control.removeAttribute("aria-describedby");
    });
}

/** SurveyJS's wrapper around a field's controls: under them, on the field's card, the state of its list. */
export default function QuestionStatus({ element, question }) {
    const form = useContext(FormContext);
    const line = useRef(null);
    const status = form && lineOf(form, question);
    const id = statusId(question);
    useDescription(line, id, Boolean(status));
    // the button goes with the click: the focus stays at the field, whose line then says "Loading ..."
    const retry = () => {
        form.retry(question);
        question.focus();
    };
    return (
        <>
            {element}
            <div id={id} ref={line} className={["udsv-status", status?.isError && "udsv-status-error"].filter(Boolean).join(" ")} role="status">
                {status?.isLoading && <span className="udsv-spinner" aria-hidden="true" />}
                {status && <span>{status.text}</span>}
                {status?.canRetry && <button type="button" className="udsv-button" onClick={retry}>{form.labels.retry}</button>}
            </div>
        </>
    );
}
