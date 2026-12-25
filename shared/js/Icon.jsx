import React from "react";

/*
 * A module's icon component: draws an icon of its set (icons.js) as inline SVG with its class prefix.
 * Icons are decoration next to a visible text or an aria-label, so they are hidden from assistive
 * technology.
 */

/**
 * @param {Record<string, string>} icons the paths by name
 * @param {string} prefix the module's class prefix
 * @returns {(props: { name: string, className?: string }) => React.ReactElement | null} an unknown name draws nothing
 */
export function createIcon(icons, prefix) {
    return function Icon({ name, className }) {
        const d = Object.hasOwn(icons, name) ? icons[name] : null;
        if (!d) return null;
        return (
            <svg className={className ? `${prefix}-icon ${className}` : `${prefix}-icon`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                <path d={d} />
            </svg>
        );
    };
}
