import React from "react";
import DetailBlocks from "../../../shared/js/DetailBlocks";
import DetailPanel, { DetailActions, DetailContent } from "../../../shared/js/DetailPanel";
import History from "./History";
import { typeStyle } from "../../../shared/js/typeList.js";
import Icon from "./Icon";
import { localeOf } from "./options.js";

/*
 * The detail panel (shared/js/DetailPanel.jsx) of the selected event: its type, title, time and blocks,
 * what -DetailContent returned, the buttons of -Actions and Delete when -OnDelete is set.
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
                {type && <span className={`udec-tag udec-type-${type.slot}`} style={typeStyle("udec", type)}>{type.label}</span>}
                {/* takes the focus when the event is back after a failed delete (useDelete.js) */}
                <h3 className="udec-panel-title" tabIndex={-1}>{event.title}</h3>
            </div>
            <div className="udec-when">{when(event, locale)}</div>
            {x.subtitle && <div className="udec-when">{x.subtitle}</div>}
            {/* keyed by the event, so a block's own state (the run history's Tab stop) starts afresh */}
            <DetailBlocks key={event.id} prefix="udec" blocks={x.details || []} onAction={onAction}
                history={{ title: labels.runs, render: (block) => <History block={block} labels={labels} /> }} />
            <DetailContent prefix="udec" detail={detail} render={render} labels={labels} />
            {(actions.length > 0 || canDelete) && <DetailActions prefix="udec" Icon={Icon} actions={actions} onAction={onAction}>
                {canDelete && <button type="button" className="udec-button udec-button-danger" onClick={onDelete}><Icon name="trash" />{labels.delete}</button>}
            </DetailActions>}
        </>
    );
}

export default function Panel(props) {
    const { id, event, notice, labels, collapsed, onCollapse, onClose } = props;
    return (
        <DetailPanel prefix="udec" Icon={Icon} id={id} labels={labels} collapsed={collapsed} onCollapse={onCollapse} onClose={onClose} empty={notice || labels.empty}>
            {event && <Details {...props} />}
        </DetailPanel>
    );
}
