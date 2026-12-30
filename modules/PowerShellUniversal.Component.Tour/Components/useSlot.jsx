import React, { useCallback, useState } from "react";
import { createPortal } from "react-dom";

/**
 * A place in a window of driver.js where React draws PSU components.
 * @param {(content: object[]) => React.ReactNode} render PSU's own renderer
 * @returns {[React.ReactNode, (slot: { host: Element, content: object[] } | null) => void]}
 */
export function useSlot(render) {
    const [slot, setSlot] = useState(null);
    const show = useCallback((next) => setSlot(next?.host ? next : null), []);
    const portal = slot && render ? createPortal(<>{render(slot.content)}</>, slot.host) : null;
    return [portal, show];
}
