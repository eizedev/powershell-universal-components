import React, { useState } from "react";

/** A picture, or the sign of a missing one with its description when it may not or does not load. */
export default function Picture({ source, alt, missing, className, style, eager = false }) {
    const [failed, setFailed] = useState(null);
    if (!source || failed === source) return <span className={`udmd-missing${className ? ` ${className}` : ""}`} style={style}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4l16 16M8 4h12v12M4 8v12h12M4 17l5-5 7 7" /></svg>{alt || missing}</span>;
    return <img className={className} style={style} src={source} alt={alt || ""} loading={eager ? "eager" : "lazy"} decoding="async" draggable="false" onError={() => setFailed(source)} />;
}
