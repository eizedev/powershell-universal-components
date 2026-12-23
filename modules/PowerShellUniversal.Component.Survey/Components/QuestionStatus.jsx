import React, { createContext, useContext } from "react";
import { fill } from "./labels.js";
import { statusId } from "./model.js";

/** The form around a field, for what SurveyJS draws inside it. */
export const FormContext = createContext(null);

/** What the line under a field says about its list, or null. */
function statusOf(form, question) {
    const notice = form.notices.get(question.name);
    if (notice) return { text: notice, isError: true };
    const list = form.stateOf(question);
    if (!list || list.state === "loaded") return null;
    if (list.address) return { text: fill(form.labels.notAllowed, { address: list.address }), isError: true };
    if (list.state === "failed") return { text: form.labels.listFailed, isError: true, canRetry: true };
    return { text: form.labels[list.state], isLoading: list.state === "loading" };
}

/** SurveyJS's wrapper around a field's controls: under them, on the field's card, the state of its list. */
export default function QuestionStatus({ element, question }) {
    const form = useContext(FormContext);
    const status = form && statusOf(form, question);
    return (
        <>
            {element}
            <div id={statusId(question)} className={["udsv-status", status?.isError && "udsv-status-error"].filter(Boolean).join(" ")} role="status">
                {status?.isLoading && <span className="udsv-spinner" aria-hidden="true" />}
                {status && <span>{status.text}</span>}
                {status?.canRetry && <button type="button" className="udsv-button" onClick={() => form.retry(question)}>{form.labels.retry}</button>}
            </div>
        </>
    );
}
