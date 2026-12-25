import React from "react";
import Dialog from "./Dialog";

/*
 * The question before a delete. Cancel has the focus first, so a key held down from the delete does not
 * confirm it.
 * @param {{question: {id: string, title: string, text?: string}, labels: Record<string, string>, onAnswer: (yes: boolean) => void}} props
 */
export default function DeleteQuestion({ question, labels, onAnswer }) {
    return (
        <Dialog role="alertdialog" onClose={() => onAnswer(false)} aria-labelledby={`${question.id}-title`} aria-describedby={question.text ? `${question.id}-text` : undefined}>
            <h3 id={`${question.id}-title`} className="udgt-dialog-title">{question.title}</h3>
            {question.text && <p id={`${question.id}-text`} className="udgt-text">{question.text}</p>}
            <div className="udgt-actions">
                <button type="button" className="udgt-button" autoFocus onClick={() => onAnswer(false)}>{labels.cancel}</button>
                <button type="button" className="udgt-button udgt-button-danger" onClick={() => onAnswer(true)}>{labels.delete}</button>
            </div>
        </Dialog>
    );
}
