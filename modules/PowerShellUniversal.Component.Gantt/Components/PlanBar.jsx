import React, { useEffect, useState } from "react";
import Icon from "./Icon";
import { Command } from "../../../shared/js/DataBar";
import { useRowFit } from "../../../shared/js/useRowFit.js";

/*
 * The toolbar's second row, over the chart beside the panel's head: Add (with -OnCreate), open and close
 * all branches, the zoom and Today, and at the end the views. The first row, over chart and panel, is
 * shared/js/DataBar.jsx, which also says what a narrow row hides.
 */
const VIEW_ICONS = { plan: "timeline", roadmap: "roadmap" };

function IconButton({ icon, label, ...rest }) {
    return (
        <button type="button" className="udgt-button udgt-command udgt-icon-only" aria-label={label} data-tip={label} {...rest}>
            <Icon name={icon} />
        </button>
    );
}

/** Whether the table is shown: SVAR hides it when a reader closes it, and in a narrow container. */
function useTable(api) {
    const [shown, setShown] = useState(true);
    useEffect(() => api?.getReactiveState()._displayPanels.subscribe((panels) => setShown(!panels || panels.includes("grid"))), [api]);
    return shown;
}

export default function PlanBar({ api, labels, views, view, onView, canAdd, branches, actions, today, tools, zoom }) {
    const row = useRowFit("udgt");
    const table = useTable(api);
    // -NoToolbar leaves the views, which nothing else switches
    if (!tools && views.length < 2) return null;
    return (
        <div ref={row} className="udgt-bar udgt-view-bar">
            {tools && <div className="udgt-group udgt-bar-start">
                {canAdd && <Command prefix="udgt" Icon={Icon} icon="plus" label={labels.add} onClick={actions.add} />}
                {branches && <IconButton icon="openAll" label={labels.openAll} onClick={() => actions.openAll(true)} />}
                {branches && <IconButton icon="closeAll" label={labels.closeAll} onClick={() => actions.openAll(false)} />}
                <IconButton icon="table" label={table ? labels.hideTable : labels.showTable} onClick={() => actions.showTable(!table)} />
                {zoom && <IconButton icon="zoomOut" label={labels.zoomOut} onClick={() => actions.zoom(-1)} />}
                {zoom && <IconButton icon="zoomIn" label={labels.zoomIn} onClick={() => actions.zoom(1)} />}
                {zoom && <IconButton icon="fit" label={labels.fit} onClick={actions.fit} />}
                {today && <Command prefix="udgt" Icon={Icon} icon="today" label={labels.today} onClick={actions.today} />}
            </div>}
            {views.length > 1 && (
                <div className="udgt-bar-end udgt-group">
                    <div className="udgt-group udgt-views" role="group" aria-label={labels.views}>
                        {views.map((v) => <Command prefix="udgt" Icon={Icon} key={v} icon={VIEW_ICONS[v]} label={labels[v]} aria-pressed={view === v} onClick={() => onView(v)} />)}
                    </div>
                </div>
            )}
        </div>
    );
}
