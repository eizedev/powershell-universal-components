import React from "react";

/** New-UDNumberGroup: numbers side by side in equal columns, as many as fit, below each other on a phone. */
export default function NumberGroup({ id, children, className, style, minimumWidth, render }) {
    const width = minimumWidth ? { "--udmd-column": minimumWidth } : {};
    return <div id={id} className={["udmd", "udmd-group", className || ""].filter(Boolean).join(" ")} style={{ ...width, ...(style || {}) }}>{render ? render(children) : null}</div>;
}
