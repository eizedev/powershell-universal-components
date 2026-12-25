import React, { createContext, useContext, useLayoutEffect, useRef, useState } from "react";
import { numericFontSize } from "../../../shared/js/fontSize.js";
import { useFullWidth } from "./useFullWidth.js";

/*
 * The outer element of every component of this module: the id, -ClassName and -Style, and inside it PSU's
 * own New-UDPaper unless the command got -NoCard. So a component stands on the same surface as PSU's
 * tables and cards, whatever the app's theme makes of it.
 *
 * PSU's Paper keeps the children of its first render (measured on PSU 2026.3.5): an element handed to it
 * would never change. So it gets one element that never changes, and that one reads the content from a context.
 */
const Content = createContext(null);
const Slot = () => useContext(Content);
const SLOT = [<Slot key="content" />];

function Paper({ id, render }) {
    // outside PSU (the documentation site, tests) there is no Paper; media.css draws one
    if (typeof render !== "function") return <div className="udmd-paper udmd-paper-plain">{SLOT}</div>;
    return render({ type: "mu-paper", isPlugin: true, id: `${id}-paper`, className: "udmd-paper", elevation: 1, square: false, style: {}, children: SLOT });
}

export default function Frame({ props, kind, flush = false, children }) {
    const { id, card, className, style, render, fullWidth } = props;
    const root = useRef(null);
    const [fontSize, setFontSize] = useState(undefined);
    useLayoutEffect(() => setFontSize(numericFontSize(root.current, "--psu-media-font-size")), []);
    const wide = useFullWidth(root, Boolean(fullWidth) && typeof render === "function");
    const classes = ["udmd", `udmd-${kind}`, fullWidth ? "udmd-full" : "", card ? "udmd-carded" : "", card && flush ? "udmd-flush" : "", className || ""].filter(Boolean).join(" ");
    return (
        <div id={id} ref={root} className={classes} style={{ ...(fontSize ? { "--udmd-font-size": fontSize } : {}), ...wide, ...(style || {}) }}>
            {card ? <Content.Provider value={children}><Paper id={id} render={render} /></Content.Provider> : children}
        </div>
    );
}
