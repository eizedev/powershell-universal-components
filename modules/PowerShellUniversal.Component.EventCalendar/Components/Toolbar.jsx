import React from "react";

/*
 * Above the calendar: the search over title and detail texts, the type filter (one toggle per type,
 * its colour from the type's token) and the export buttons. Each part shows only when switched on.
 */
export default function Toolbar({ labels, search, query, onQuery, types, hidden, onToggle, formats, onExport }) {
    if (!search && !types.length && !formats.length) return null;
    return (
        <div className="udec-toolbar">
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
        </div>
    );
}
