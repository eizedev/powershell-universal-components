import React, { useEffect, useRef } from "react";

/*
 * A modal dialog of the browser, for the question before a delete and the task form: it holds the focus,
 * stands above the enlarged and the full-screen chart, and Escape calls onClose. The focus returns to
 * where it was. onClose may leave it open, to ask first.
 */
export default function Dialog({ onClose, children, className = "", ...rest }) {
    const dialog = useRef(null);
    useEffect(() => {
        const el = dialog.current;
        const back = el.ownerDocument.activeElement;
        el.showModal();
        return () => back?.focus?.({ preventScroll: true });
    }, []);
    return (
        // the keys stay here: SVAR's Backspace and the frame's Escape listen further out
        <dialog ref={dialog} className={`udgt-dialog ${className}`} aria-modal="true" {...rest}
            onKeyDown={(e) => e.stopPropagation()} onCancel={(e) => { e.preventDefault(); onClose(); }}
            // a browser may close it without asking, as Chrome does at the second Escape: open again, and ask
            onClose={() => { dialog.current.showModal(); onClose(); }}>
            {children}
        </dialog>
    );
}
