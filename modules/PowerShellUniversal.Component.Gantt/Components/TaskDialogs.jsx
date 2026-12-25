import React from "react";
import { longDate } from "./dates.js";
import DeleteQuestion from "./DeleteQuestion";
import TaskForm from "./TaskForm";

/** The task form and the question before a delete, one of them or none. */
export default function TaskDialogs({ reader, types, labels, locale, plan, draftRef, save, host }) {
    const { form, question } = reader;
    const close = (saving) => {
        reader.setForm(null);
        // closed while it saved: a failure shows over the chart
        saving?.then((text) => { if (text) reader.setMessage(text); });
    };
    const answer = (yes) => {
        reader.setQuestion(null);
        if (!yes) return;
        plan.confirmed(question);
        // the button or the row that had the focus may be gone with the task
        requestAnimationFrame(() => {
            const chart = host.current;
            if (chart && chart.ownerDocument.activeElement === chart.ownerDocument.body) chart.querySelector(".wx-layout")?.focus({ preventScroll: true });
        });
    };
    return (
        <>
            {form && <TaskForm form={form} types={types} labels={labels} format={longDate(locale)} draftRef={draftRef} onSave={(values) => save(form, values)} onClose={close} />}
            {question && <DeleteQuestion question={question} labels={labels} onAnswer={answer} />}
        </>
    );
}
