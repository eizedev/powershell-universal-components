import React from "react";

/*
 * The detail panel beside a component (below it in a narrow container): a head in the toolbar band with
 * the button that collapses the panel to a narrow strip, and the selected item's details as children;
 * without an item, a text. `prefix` is the module's class prefix, `Icon` its icon component (Icon.jsx).
 */
export default function DetailPanel({ prefix, Icon, id, labels, collapsed, onCollapse, onClose, empty, children }) {
    // one toggle in both states, at the same place in the head: React keeps the element, so the focus
    // stays on it and its aria-expanded changes where a screen reader is
    return (
        <aside id={id} className={collapsed ? `${prefix}-panel ${prefix}-panel-collapsed` : `${prefix}-panel`} aria-label={labels.details}>
            <div className={`${prefix}-panel-head`}>
                {!collapsed && <span className={`${prefix}-panel-name`}>{labels.details}</span>}
                {!collapsed && children && <button type="button" className={`${prefix}-close`} aria-label={labels.close} title={labels.close} onClick={onClose}><Icon name="x" /></button>}
                <button type="button" className={`${prefix}-close ${prefix}-panel-toggle`} aria-expanded={!collapsed} aria-label={collapsed ? labels.expand : labels.collapse}
                    title={collapsed ? labels.expand : labels.collapse} onClick={() => onCollapse(!collapsed)}><Icon name="panel" /></button>
            </div>
            {!collapsed && (
                <div className={children ? `${prefix}-panel-body` : `${prefix}-panel-body ${prefix}-panel-empty`} aria-live="polite">
                    {children || <p>{empty}</p>}
                </div>
            )}
        </aside>
    );
}

/** What -DetailContent returned (PSU components, rendered by PSU), or that it failed (useDetailContent.js). */
export function DetailContent({ prefix, detail, render, labels }) {
    return (
        <>
            {detail.failed && <p className={`${prefix}-notice`} role="status">{labels.detailFailed}</p>}
            {detail.content && <div className={`${prefix}-detail-content`}>{render(detail.content)}</div>}
        </>
    );
}

/** The buttons of -Actions; children follow them. */
export function DetailActions({ prefix, Icon, actions, onAction, children }) {
    return (
        <div className={`${prefix}-actions`}>
            {actions.map((a) => <button key={a.name} type="button" className={`${prefix}-button`} onClick={() => onAction(a.name)}><Icon name={a.icon} />{a.text || a.name}</button>)}
            {children}
        </div>
    );
}
