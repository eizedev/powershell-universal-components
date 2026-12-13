import React from "react";
import Blocks from "./Blocks";

/*
 * The detail panel beside the calendar (below it in a narrow container): the selected event's type,
 * title, time and blocks, what -DetailContent returned (PSU components, rendered by PSU), the
 * buttons of -Actions and Delete when -OnDelete is set.
 */
function when(event, locale) {
    const options = event.allDay ? { dateStyle: "full" } : { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" };
    // EventCalendar's Dates carry the calendar's wall-clock time in their local fields (events.js)
    const format = new Intl.DateTimeFormat(locale || undefined, options);
    const start = format.format(event.start);
    // an all-day event ends at the start of the day after it (EventCalendar's exclusive end): show its last day
    const last = event.end ? new Date(event.end) : null;
    if (last && event.allDay) last.setDate(last.getDate() - 1);
    const end = last && last > event.start ? format.format(last) : "";
    const minutes = event.end && !event.allDay ? Math.round((event.end - event.start) / 60000) : 0;
    return [start, end].filter(Boolean).join(" – ") + (minutes > 0 ? ` · ${minutes} min` : "");
}

export default function Panel({ event, type, notice, labels, locale, actions, canDelete, detail, render, onAction, onDelete, onClose }) {
    if (!event) {
        return (
            <aside className="udec-panel udec-panel-empty" aria-live="polite">
                <p>{notice || labels.empty}</p>
            </aside>
        );
    }
    const x = event.extendedProps || {};
    return (
        <aside className="udec-panel" aria-live="polite" aria-label={labels.details}>
            <div className="udec-panel-head">
                {type && <span className={`udec-tag udec-type-${type.slot}`}>{type.label}</span>}
                <button type="button" className="udec-close" aria-label={labels.close} onClick={onClose}>×</button>
            </div>
            <h3 className="udec-panel-title">{event.title}</h3>
            <div className="udec-when">{when(event, locale)}</div>
            {x.subtitle && <div className="udec-when">{x.subtitle}</div>}
            <Blocks blocks={x.details || []} labels={labels} onAction={onAction} />
            {detail && <div className="udec-detail-content">{render(detail)}</div>}
            {(actions.length > 0 || canDelete) && (
                <div className="udec-actions">
                    {actions.map((a) => <button key={a.name} type="button" className="udec-button" onClick={() => onAction(a.name)}>{a.text || a.name}</button>)}
                    {canDelete && <button type="button" className="udec-button udec-button-danger" onClick={onDelete}>{labels.delete}</button>}
                </div>
            )}
        </aside>
    );
}
