import React from "react";
import DetailBlocks from "../../../shared/js/DetailBlocks";
import DetailPanel, { DetailActions, DetailContent } from "../../../shared/js/DetailPanel";
import { typeStyle } from "../../../shared/js/typeList.js";
import Icon from "./Icon";
import { LINK_NAMES, misfit } from "./labels.js";
import { dateFormat, datesOf, daysOf, rangeText } from "./dates.js";

/*
 * The detail panel (shared/js/DetailPanel.jsx) of the selected task: its type, title, dates and progress,
 * which show without any -Details, then its blocks, what -DetailContent returned, the buttons of
 * -Actions, and Edit and Delete where their handlers are set. Or the selected dependency.
 */
/** One side of a task's dependencies, each a button that goes to the task. */
function Dependencies({ label, items, labels, onShow }) {
    return items.length === 0 ? null : (
        <>
            <dt>{label}</dt>
            <dd>
                <ul className="udgt-dependencies">
                    {items.map((d) => (
                        <li key={d.link}>
                            <button type="button" className="udgt-text-button" onClick={() => onShow(d.id)}>{d.text}</button>
                            {d.type !== "e2s" && <span className="udgt-muted">{` (${labels[LINK_NAMES[d.type]]})`}</span>}
                            {d.broken && <span className="udgt-broken">{misfit(labels, d)}</span>}
                        </li>
                    ))}
                </ul>
            </dd>
        </>
    );
}

function Details({ task, type, needs, locked, labels, locale, actions, detail, render, onAction, onEdit, onDelete, onShow }) {
    const dates = datesOf(task);
    const days = daysOf(dates);
    const kind = task.kind ?? task.type;
    return (
        <>
            <div className="udgt-panel-top">
                {type && <span className={`udgt-tag udgt-type-${type.slot}`} style={typeStyle("udgt", type)}>{type.label}</span>}
                {kind === "milestone" && <span className="udgt-tag udgt-tag-kind">{labels[kind]}</span>}
                <h3 className="udgt-panel-title" tabIndex={-1}>{task.text}</h3>
            </div>
            <dl className="udgt-fields">
                <dt>{kind === "milestone" ? labels.start : `${labels.start} – ${labels.end}`}</dt>
                <dd>{rangeText(dates, dateFormat(locale))}</dd>
                {days !== null && <><dt>{labels.days}</dt><dd>{days}</dd></>}
                {kind !== "milestone" && <><dt>{labels.progress}</dt><dd><span className="udgt-meter"><span className="udgt-meter-bar" aria-hidden="true"><i style={{ width: `${task.progress}%` }} /></span>{`${task.progress} %`}</span></dd></>}
                <Dependencies label={labels.dependsOn} items={needs.before} labels={labels} onShow={onShow} />
                <Dependencies label={labels.neededBy} items={needs.after} labels={labels} onShow={onShow} />
            </dl>
            <DetailBlocks key={task.id} prefix="udgt" blocks={task.blocks || []} onAction={onAction} />
            <DetailContent prefix="udgt" detail={detail} render={render} labels={labels} />
            {(actions.length > 0 || onEdit || onDelete) && <DetailActions prefix="udgt" Icon={Icon} actions={actions} onAction={onAction}>
                {onEdit && <button type="button" className="udgt-button" aria-disabled={locked || undefined} onClick={onEdit}><Icon name="edit" />{labels.edit}</button>}
                {onDelete && <button type="button" className="udgt-button udgt-button-danger" aria-disabled={locked || undefined} onClick={onDelete}><Icon name="trash" />{labels.delete}</button>}
            </DetailActions>}
        </>
    );
}

/** The dependency a reader selected: the tasks at its ends, its kind and a button to delete it. */
function LinkDetails({ link, locked, labels, onShow, onDeleteLink }) {
    const end = (task) => <button type="button" className="udgt-text-button" onClick={() => onShow(task.id)}>{task.text}</button>;
    return (
        <>
            <h3 className="udgt-panel-title" tabIndex={-1}>{labels.dependency}</h3>
            <dl className="udgt-fields">
                <dt>{labels.from}</dt><dd>{end(link.source)}</dd>
                <dt>{labels.to}</dt><dd>{end(link.target)}</dd>
                <dt>{labels.dependencyKind}</dt>
                <dd>{labels[LINK_NAMES[link.type]]}{link.broken && <span className="udgt-broken">{misfit(labels, { type: link.type, source: link.source.text, target: link.target.text })}</span>}</dd>
            </dl>
            <div className="udgt-actions">
                <button type="button" className="udgt-button udgt-button-danger" aria-disabled={locked || undefined} onClick={onDeleteLink}><Icon name="trash" />{labels.delete}</button>
            </div>
        </>
    );
}

export default function Panel(props) {
    const { id, task, link, notice, labels, collapsed, onCollapse, onClose } = props;
    return (
        <DetailPanel prefix="udgt" Icon={Icon} id={id} labels={labels} collapsed={collapsed} onCollapse={onCollapse} onClose={onClose} empty={notice || labels.empty}>
            {task ? <Details {...props} /> : link && <LinkDetails {...props} />}
        </DetailPanel>
    );
}
