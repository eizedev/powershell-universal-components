import React, { useState } from "react";

/**
 * A picture. When it may not or does not load, a sign stands in its place with the description, the title or `note`,
 * which says so and is what a screen reader hears of the sign.
 */
export default function Picture({ source, alt, title, note, className, style, eager = false }) {
    const [failed, setFailed] = useState(null);
    if (source && failed !== source) return <img className={className} style={style} src={source} alt={alt || ""} loading={eager ? "eager" : "lazy"} decoding="async" draggable="false" onError={() => setFailed(source)} />;
    const name = alt || title;
    return (
        <span className={`udmd-missing${className ? ` ${className}` : ""}`} style={style}>
            <svg viewBox="0 0 24 24" {...(name ? { role: "img", "aria-label": note } : { "aria-hidden": "true" })}><path d="M4 4l16 16M8 4h12v12M4 8v12h12M4 17l5-5 7 7" /></svg>
            <span>{name || note}</span>
        </span>
    );
}
