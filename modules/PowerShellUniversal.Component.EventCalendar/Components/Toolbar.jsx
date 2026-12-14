import React from "react";
import Icon from "./Icon";
import ExportMenu from "./ExportMenu";

/*
 * The first row of the toolbar band, the calendar's own actions as in pivotkit: the search over title
 * and detail texts and the type filter (one toggle per type, its colour from the type's token) at the
 * start; at the end, together, the Export menu with the formats switched on, Enlarge and Full screen
 * (useFrame.js). EventCalendar's own toolbar (navigation, title, views) is the second row, the
 * content's controls; its buttons get their icons in eventcalendar.css.
 */
export default function Toolbar({ labels, search, query, onQuery, types, hidden, onToggle, formats, onExport, frame }) {
    return (
        <div className="udec-bar">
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
            {/* the right group acts on the whole calendar: Export, Enlarge, Full screen */}
            <div className="udec-bar-end">
                {formats.length > 0 && <ExportMenu labels={labels} formats={formats} onExport={onExport} />}
                {/* the name says what a click does: Enlarge, or Reduce while enlarged */}
                {/* narrow, only the icon shows (eventcalendar.css): the text stays the name, the title its tip */}
                <button type="button" className="udec-button udec-enlarge" title={frame.enlarged ? labels.reduce : labels.enlarge} onClick={() => frame.setEnlarged(!frame.enlarged)}>
                    <Icon name={frame.enlarged ? "reduce" : "enlarge"} />
                    <span className="udec-label">{frame.enlarged ? labels.reduce : labels.enlarge}</span>
                </button>
                {frame.fullOk && (
                    <button type="button" className="udec-button udec-full" title={frame.full ? labels.exitFullScreen : labels.fullScreen} onClick={frame.toggleFull}>
                        <Icon name={frame.full ? "exitFullScreen" : "fullScreen"} />
                        <span className="udec-label">{frame.full ? labels.exitFullScreen : labels.fullScreen}</span>
                    </button>
                )}
            </div>
        </div>
    );
}
