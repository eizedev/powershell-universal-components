import React from "react";
import DetailBlocks from "../../../shared/js/DetailBlocks";
import History from "./History";
import Icon from "./Icon";
import { localeOf } from "./options.js";

/*
 * The detail panel beside the calendar (below it in a narrow container): a head in the toolbar band
 * with the button that collapses the panel to a narrow strip, then the selected event's type, title,
 * time and blocks, what -DetailContent returned (PSU components, rendered by PSU), the buttons of
 * -Actions and Delete when -OnDelete is set.
 */
function when(event, locale) {
    const options = event.allDay ? { dateStyle: "full" } : { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" };
    // EventCalendar's Dates carry the calendar's wall-clock time in their local fields (events.js)
    const format = new Intl.DateTimeFormat(localeOf(locale), options);
    const start = format.format(event.start);
    // an all-day event ends at the start of the day after it (EventCalendar's exclusive end): show its last day
    const last = event.end ? new Date(event.end) : null;
    if (last && event.allDay) last.setDate(last.getDate() - 1);
    const end = last && last > event.start ? format.format(last) : "";
    const minutes = event.end && !event.allDay ? Math.round((event.end - event.start) / 60000) : 0;
    return [start, end].filter(Boolean).join(" – ") + (minutes > 0 ? ` · ${minutes} min` : "");
}

function Details({ event, type, labels, locale, actions, canDelete, detail, render, onAction, onDelete }) {
    const x = event.extendedProps || {};
    return (
        <>
            <div className="udec-panel-top">
                {type && <span className={`udec-tag udec-type-${type.slot}`}>{type.label}</span>}
                {/* takes the focus when the event is back after a failed delete (useDelete.js) */}
                <h3 className="udec-panel-title" tabIndex={-1}>{event.title}</h3>
            </div>
            <div className="udec-when">{when(event, locale)}</div>
            {x.subtitle && <div className="udec-when">{x.subtitle}</div>}
            {/* keyed by the event, so a block's own state (the run history's Tab stop) starts afresh */}
            <DetailBlocks key={event.id} prefix="udec" blocks={x.details || []} onAction={onAction}
                history={{ title: labels.runs, render: (block) => <History block={block} labels={labels} /> }} />
            {detail.failed && <p className="udec-notice" role="status">{labels.detailFailed}</p>}
            {detail.content && <div className="udec-detail-content">{render(detail.content)}</div>}
            {(actions.length > 0 || canDelete) && <div className="udec-actions">
                {actions.map((a) => <button key={a.name} type="button" className="udec-button" onClick={() => onAction(a.name)}><Icon name={a.icon} />{a.text || a.name}</button>)}
                {canDelete && <button type="button" className="udec-button udec-button-danger" onClick={onDelete}><Icon name="trash" />{labels.delete}</button>}
            </div>}
        </>
    );
}

export default function Panel(props) {
    const { event, notice, labels, collapsed, onCollapse, onClose } = props;
    // one toggle in both states, at the same place in the head: React keeps the element, so the focus
    // stays on it and its aria-expanded changes where a screen reader is
    return (
        <aside id={props.id} className={collapsed ? "udec-panel udec-panel-collapsed" : "udec-panel"} aria-label={labels.details}>
            <div className="udec-panel-head">
                {!collapsed && <span className="udec-panel-name">{labels.details}</span>}
                {!collapsed && event && <button type="button" className="udec-close" aria-label={labels.close} title={labels.close} onClick={onClose}><Icon name="x" /></button>}
                <button type="button" className="udec-close udec-panel-toggle" aria-expanded={!collapsed} aria-label={collapsed ? labels.expand : labels.collapse}
                    title={collapsed ? labels.expand : labels.collapse} onClick={() => onCollapse(!collapsed)}><Icon name="panel" /></button>
            </div>
            {!collapsed && (
                <div className={event ? "udec-panel-body" : "udec-panel-body udec-panel-empty"} aria-live="polite">
                    {event ? <Details {...props} /> : <p>{notice || labels.empty}</p>}
                </div>
            )}
        </aside>
    );
}
