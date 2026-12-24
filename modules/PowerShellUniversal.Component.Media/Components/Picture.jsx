import React, { useState } from "react";

/** A picture, or its description in its place when it may not or does not load. */
export default function Picture({ source, alt, missing, className, eager = false }) {
    const [failed, setFailed] = useState(null);
    if (!source || failed === source) return <span className="udmd-missing">{alt || missing}</span>;
    return <img className={className} src={source} alt={alt || ""} loading={eager ? "eager" : "lazy"} decoding="async" draggable="false" onError={() => setFailed(source)} />;
}
