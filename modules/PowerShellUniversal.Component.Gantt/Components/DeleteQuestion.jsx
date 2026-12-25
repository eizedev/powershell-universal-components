import React, { useEffect, useRef } from "react";
import { fill } from "./labels.js";

/*
 * The question before a delete, a modal dialog of the browser: it holds the focus, stands above the
 * enlarged and the full-screen chart, and Escape answers no. Cancel has the focus first, so a key held
 * down from the delete does not confirm it.
 */
export default function DeleteQuestion({ question, labels, onAnswer }) {
    const dialog = useRef(null);
    useEffect(() => {
        const el = dialog.current;
        const back = el.ownerDocument.activeElement;
        el.showModal();
        return () => back?.focus?.({ preventScroll: true });
    }, []);
    const title = question.count > 1 ? fill(labels.deleteMany, { count: question.count }) : fill(labels.deleteTitle, { title: question.title });
    return (
        // the keys stay here: SVAR's Backspace and the frame's Escape listen further out
        <dialog ref={dialog} className="udgt-dialog" role="alertdialog" aria-modal="true" aria-labelledby={`${question.id}-title`} aria-describedby={question.children ? `${question.id}-text` : undefined}
            onKeyDown={(e) => e.stopPropagation()} onCancel={(e) => { e.preventDefault(); onAnswer(false); }}>
            <h3 id={`${question.id}-title`} className="udgt-dialog-title">{title}</h3>
            {question.children > 0 && <p id={`${question.id}-text`} className="udgt-text">{fill(labels.deleteChildren, { count: question.children })}</p>}
            <div className="udgt-actions">
                <button type="button" className="udgt-button" autoFocus onClick={() => onAnswer(false)}>{labels.cancel}</button>
                <button type="button" className="udgt-button udgt-button-danger" onClick={() => onAnswer(true)}>{labels.delete}</button>
            </div>
        </dialog>
    );
}
