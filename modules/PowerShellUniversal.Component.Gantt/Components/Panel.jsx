import React from "react";
import DetailBlocks from "../../../shared/js/DetailBlocks";
import DetailPanel, { DetailActions, DetailContent } from "../../../shared/js/DetailPanel";
import Icon from "./Icon";
import { dateFormat, datesOf, daysOf, rangeText } from "./dates.js";

/*
 * The detail panel (shared/js/DetailPanel.jsx) of the selected task: its type, title, dates and progress,
 * which show without any -Details, then its blocks, what -DetailContent returned, the buttons of
 * -Actions, and Edit and Delete where their handlers are set.
 */
function Details({ task, type, labels, locale, actions, detail, render, onAction, onEdit, onDelete }) {
    const dates = datesOf(task);
    const days = daysOf(dates);
    const kind = task.kind ?? task.type;
    return (
        <>
            <div className="udgt-panel-top">
                {type && <span className={`udgt-tag udgt-type-${type.slot}`}>{type.label}</span>}
                {kind !== "task" && <span className="udgt-tag udgt-tag-kind">{labels[kind]}</span>}
                <h3 className="udgt-panel-title" tabIndex={-1}>{task.text}</h3>
            </div>
            <dl className="udgt-fields">
                <dt>{kind === "milestone" ? labels.start : `${labels.start} – ${labels.end}`}</dt>
                <dd>{rangeText(dates, dateFormat(locale))}</dd>
                {days !== null && <><dt>{labels.days}</dt><dd>{days}</dd></>}
                {kind !== "milestone" && <><dt>{labels.progress}</dt><dd><span className="udgt-meter"><span className="udgt-meter-bar" aria-hidden="true"><i style={{ width: `${task.progress}%` }} /></span>{`${task.progress} %`}</span></dd></>}
            </dl>
            <DetailBlocks key={task.id} prefix="udgt" blocks={task.blocks || []} onAction={onAction} />
            <DetailContent prefix="udgt" detail={detail} render={render} labels={labels} />
            {(actions.length > 0 || onEdit || onDelete) && <DetailActions prefix="udgt" Icon={Icon} actions={actions} onAction={onAction}>
                {onEdit && <button type="button" className="udgt-button" onClick={onEdit}><Icon name="edit" />{labels.edit}</button>}
                {onDelete && <button type="button" className="udgt-button udgt-button-danger" onClick={onDelete}><Icon name="trash" />{labels.delete}</button>}
            </DetailActions>}
        </>
    );
}

export default function Panel(props) {
    const { id, task, notice, labels, collapsed, onCollapse, onClose } = props;
    return (
        <DetailPanel prefix="udgt" Icon={Icon} id={id} labels={labels} collapsed={collapsed} onCollapse={onCollapse} onClose={onClose} empty={notice || labels.empty}>
            {task && <Details {...props} />}
        </DetailPanel>
    );
}
