import React from "react";
import Icon from "./Icon";
import ExportMenu from "../../../shared/js/ExportMenu";
import { VIEW_ICON } from "./icons.js";
import { useRowFit } from "../../../shared/js/useRowFit.js";

/*
 * The toolbar, two rows in reading and Tab order:
 * - DataBar, over calendar and panel: the search over title and detail texts, the type filter (one
 *   toggle per type in the type's colour, also the legend) and at its end Export, Enlarge and Full
 *   screen (useFrame.js).
 * - ViewBar, over the calendar beside the panel's head: back, forward and Today, the period's title in
 *   the middle, the views at the end. It drives EventCalendar through useNavigation.js.
 * Where a row's buttons do not fit in one line with their texts, they show only their icon; the text
 * stays their name and shows as a tip on hover and focus (useRowFit.js, data-tip in eventcalendar.css).
 * Today keeps its text. The groups wrap as a whole, and only after that step.
 */

/** A button with an icon and a text a narrow row hides; data-tip shows the text then. */
function Command({ icon, label, className = "", ...rest }) {
    return (
        <button type="button" className={`udec-button udec-command ${className}`} data-tip={label} {...rest}>
            <Icon name={icon} />
            <span className="udec-label">{label}</span>
        </button>
    );
}

export function DataBar({ labels, search, query, onQuery, types, hidden, onToggle, formats, onExport, frame }) {
    const row = useRowFit("udec");
    return (
        <div ref={row} className="udec-bar udec-data-bar">
            {search && (
                <label className="udec-search">
                    <span className="udec-sr">{labels.search}</span>
                    <Icon name="search" />
                    <input type="search" value={query} placeholder={labels.searchPlaceholder} autoComplete="off" onChange={(e) => onQuery(e.target.value)} />
                </label>
            )}
            {types.length > 0 && (
                <div className="udec-types" role="group" aria-label={labels.types}>
                    {types.map((t) => {
                        const on = !hidden.has(t.name.toLowerCase());
                        return (
                            <button key={t.name} type="button" className={`udec-type-toggle udec-type-${t.slot}`} aria-pressed={on} onClick={() => onToggle(t.name)}>
                                <i className="udec-swatch" aria-hidden="true" />
                                {t.label}
                            </button>
                        );
                    })}
                </div>
            )}
            <div className="udec-bar-end udec-group">
                {formats.length > 0 && <ExportMenu prefix="udec" Icon={Icon} labels={labels} formats={formats} onExport={onExport} />}
                {/* the name says what a click does: Enlarge, or Reduce while enlarged */}
                <Command icon={frame.enlarged ? "reduce" : "enlarge"} label={frame.enlarged ? labels.reduce : labels.enlarge} onClick={() => frame.setEnlarged(!frame.enlarged)} />
                {frame.fullOk && (
                    <Command icon={frame.full ? "exitFullScreen" : "fullScreen"} label={frame.full ? labels.exitFullScreen : labels.fullScreen} onClick={frame.toggleFull} />
                )}
            </div>
        </div>
    );
}

export function ViewBar({ labels, nav, views, go }) {
    const row = useRowFit("udec");
    return (
        <div ref={row} className="udec-bar udec-view-bar">
            <div className="udec-group udec-bar-start">
                <button type="button" className="udec-button udec-command udec-icon-only" aria-label={nav?.prev} data-tip={nav?.prev} onClick={go.prev}>
                    <Icon name="chevronLeft" className="udec-flip" />
                </button>
                <button type="button" className="udec-button udec-command udec-icon-only" aria-label={nav?.next} data-tip={nav?.next} onClick={go.next}>
                    <Icon name="chevronRight" className="udec-flip" />
                </button>
                {/* off while the shown period holds today, as EventCalendar's own button was */}
                <Command icon="today" label={labels.today} className="udec-today" disabled={nav?.hasToday} onClick={go.today} />
            </div>
            <h2 className="udec-title">{nav?.title}</h2>
            <div className="udec-bar-end udec-group">
                {views.length > 1 && (
                    <div className="udec-group udec-views" role="group" aria-label={labels.views}>
                        {views.map((v) => (
                            <Command key={v} icon={VIEW_ICON[v]} label={labels[v]} aria-pressed={nav?.view === v} onClick={() => go.view(v)} />
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
