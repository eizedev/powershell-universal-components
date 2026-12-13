import React from "react";
import { ICONS } from "./icons.js";

/*
 * An icon of icons.js as inline SVG. Icons are decoration next to a visible text or an aria-label, so
 * they are hidden from assistive technology.
 */

/** @param {{ name: string, className?: string }} props a name of ICONS; an unknown name draws nothing */
export default function Icon({ name, className }) {
    const d = Object.hasOwn(ICONS, name) ? ICONS[name] : null;
    if (!d) return null;
    return (
        <svg className={className ? `udec-icon ${className}` : "udec-icon"} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
            <path d={d} />
        </svg>
    );
}
