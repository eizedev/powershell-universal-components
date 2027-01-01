import React from "react";
import ExportMenu from "./ExportMenu";
import { typeStyle } from "./typeList.js";
import { useRowFit } from "./useRowFit.js";

/*
 * The toolbar row over a component: the search over titles and detail texts, the type filter (one
 * toggle per type in the type's colour, also the legend) and at its end Export, Enlarge and Full screen
 * (useFrame.js). Where its buttons do not fit in one line with their texts, they show only their icon;
 * the text stays their name and shows as a tip on hover and focus (useRowFit.js, data-tip in the
 * module's stylesheet). The groups wrap as a whole, and only after that step. `prefix` is the module's
 * class prefix, `Icon` its icon component (Icon.jsx).
 */

/** A button with an icon and a text a narrow row hides; data-tip shows the text then. `marked` puts a dot on it. */
export function Command({ prefix, Icon, icon, label, marked, className = "", ...rest }) {
    return (
        <button type="button" className={`${prefix}-button ${prefix}-command ${className}`} data-tip={label} {...rest}>
            <Icon name={icon} />
            <span className={`${prefix}-label`}>{label}</span>
            {marked && <i className={`${prefix}-mark`} aria-hidden="true" />}
        </button>
    );
}

/** What stands at the row's end: Export, Enlarge and Full screen. */
export function FrameCommands({ prefix, Icon, labels, formats, onExport, frame }) {
    return (
        <>
            {formats.length > 0 && <ExportMenu prefix={prefix} Icon={Icon} labels={labels} formats={formats} onExport={onExport} />}
            {/* the name says what a click does: Enlarge, or Reduce while enlarged */}
            <Command prefix={prefix} Icon={Icon} icon={frame.enlarged ? "reduce" : "enlarge"} label={frame.enlarged ? labels.reduce : labels.enlarge} onClick={() => frame.setEnlarged(!frame.enlarged)} />
            {frame.fullOk && (
                <Command prefix={prefix} Icon={Icon} icon={frame.full ? "exitFullScreen" : "fullScreen"} label={frame.full ? labels.exitFullScreen : labels.fullScreen} onClick={frame.toggleFull} />
            )}
        </>
    );
}

export default function DataBar({ prefix, Icon, labels, search, query, onQuery, types, hidden, onToggle, formats, onExport, frame }) {
    const row = useRowFit(prefix);
    return (
        <div ref={row} className={`${prefix}-bar ${prefix}-data-bar`}>
            {search && (
                <label className={`${prefix}-search`}>
                    <span className={`${prefix}-sr`}>{labels.search}</span>
                    <Icon name="search" />
                    <input type="search" value={query} placeholder={labels.searchPlaceholder} autoComplete="off" onChange={(e) => onQuery(e.target.value)} />
                </label>
            )}
            {types.length > 0 && (
                <div className={`${prefix}-types`} role="group" aria-label={labels.types}>
                    {types.map((t) => {
                        const on = !hidden.has(t.name.toLowerCase());
                        return (
                            <button key={t.name} type="button" className={`${prefix}-type-toggle ${prefix}-type-${t.slot}`} style={typeStyle(prefix, t)} aria-pressed={on} onClick={() => onToggle(t.name)}>
                                <i className={`${prefix}-swatch`} aria-hidden="true" />
                                {t.label}
                            </button>
                        );
                    })}
                </div>
            )}
            <div className={`${prefix}-bar-end ${prefix}-group`}>
                <FrameCommands {...{ prefix, Icon, labels, formats, onExport, frame }} />
            </div>
        </div>
    );
}
