import React from "react";

/*
 * The first row of the toolbar band: the search over title and detail texts, the type filter (one
 * toggle per type, its colour from the type's token), the export buttons, each when switched on, and
 * at the end Enlarge and Full screen (useFrame.js). EventCalendar's own toolbar (navigation, title,
 * views) is the second row.
 */
export default function Toolbar({ labels, search, query, onQuery, types, hidden, onToggle, formats, onExport, frame }) {
    return (
        <div className="udec-bar">
            {search && (
                <label className="udec-search">
                    <span className="udec-sr">{labels.search}</span>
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
            {formats.length > 0 && (
                <div className="udec-export" role="group" aria-label={labels.export}>
                    {formats.map((f) => <button key={f} type="button" className="udec-button" onClick={() => onExport(f)}>{f.toUpperCase()}</button>)}
                </div>
            )}
            <div className="udec-bar-end">
                {/* the name says what a click does: Enlarge, or Reduce while enlarged */}
                <button type="button" className="udec-button udec-enlarge" onClick={() => frame.setEnlarged(!frame.enlarged)}>{frame.enlarged ? labels.reduce : labels.enlarge}</button>
                {frame.fullOk && <button type="button" className="udec-button udec-full" onClick={frame.toggleFull}>{frame.full ? labels.exitFullScreen : labels.fullScreen}</button>}
            </div>
        </div>
    );
}
