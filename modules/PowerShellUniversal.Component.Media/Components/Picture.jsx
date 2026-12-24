import React, { useState } from "react";

/** A picture, or its description in its place when it may not or does not load. */
export default function Picture({ source, alt, missing, className, style, eager = false }) {
    const [failed, setFailed] = useState(null);
    if (!source || failed === source) return <span className={`udmd-missing${className ? ` ${className}` : ""}`} style={style}>{alt || missing}</span>;
    return <img className={className} style={style} src={source} alt={alt || ""} loading={eager ? "eager" : "lazy"} decoding="async" draggable="false" onError={() => setFailed(source)} />;
}
