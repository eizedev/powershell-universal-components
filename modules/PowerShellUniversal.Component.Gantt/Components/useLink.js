import { useEffect, useState } from "react";
import { isBroken } from "./links.js";

/*
 * The dependency the reader selected with a click on its line: a task or a dependency is selected, never both.
 * SVAR marks the line and lets go of it on a click anywhere else; so does this, except for a click in the
 * detail panel, which shows it, and in the question before it is deleted.
 */
export function useLink(root) {
    const [id, setId] = useState(null);
    useEffect(() => {
        const doc = root.current?.ownerDocument;
        if (!id || !doc) return undefined;
        const onClick = (e) => { if (!e.target.closest?.(".udgt-panel, dialog, [data-link-id]")) setId(null); };
        doc.addEventListener("click", onClick);
        return () => doc.removeEventListener("click", onClick);
    }, [id, root]);
    return {
        id, choose: setId,
        /** SVAR's line too: it listens for a click beside it. */
        clear: () => { if (id) root.current?.ownerDocument.dispatchEvent(new MouseEvent("click")); setId(null); }
    };
}

/** The selected dependency with the tasks at its ends, for the panel and the keys; null when it is gone. */
export function linkOf(id, api) {
    const link = id && api?.getState().links.byId(id);
    const [source, target] = link ? [api.getTask(link.source), api.getTask(link.target)] : [];
    return source && target ? { id, type: link.type, source, target, broken: isBroken(link, source, target) } : null;
}
