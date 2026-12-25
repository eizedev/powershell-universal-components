import React, { useId, useState } from "react";
import Icon from "./Icon";
import { Command } from "../../../shared/js/DataBar";
import { useRowFit } from "../../../shared/js/useRowFit.js";
import { useBars } from "./useBars.js";

/*
 * The toolbar's second row, over the chart beside the panel's head: Add (with -OnCreate), open and close
 * all branches, the zoom and Today, and at the end the views. The first row, over chart and panel, is
 * shared/js/DataBar.jsx, which also says what a narrow row hides. Without a search and a type filter that
 * row would be empty but for its end, which then stands at the end of this one. On a phone one button opens
 * the first row and the rarer tools here.
 */
const VIEW_ICONS = { plan: "timeline", roadmap: "roadmap" };

function IconButton({ icon, label, ...rest }) {
    return (
        <button type="button" className="udgt-button udgt-command udgt-icon-only" aria-label={label} data-tip={label} {...rest}>
            <Icon name={icon} />
        </button>
    );
}

/** The tools for the chart itself; in a narrow frame behind the button, else in the row. */
function ChartTools({ api, labels, branches, zoom, actions }) {
    const { table } = useBars(api);
    return (
        <>
            {branches && <IconButton icon="openAll" label={labels.openAll} onClick={() => actions.openAll(true)} />}
            {branches && <IconButton icon="closeAll" label={labels.closeAll} onClick={() => actions.openAll(false)} />}
            <IconButton icon="table" label={table ? labels.hideTable : labels.showTable} onClick={() => actions.showTable(!table)} />
            {zoom && <IconButton icon="zoomOut" label={labels.zoomOut} onClick={() => actions.zoom(-1)} />}
            {zoom && <IconButton icon="zoomIn" label={labels.zoomIn} onClick={() => actions.zoom(1)} />}
            {zoom && <IconButton icon="fit" label={labels.fit} onClick={actions.fit} />}
        </>
    );
}

/**
 * @param {object} props with `narrow`: a phone's width, where the button Search and tools opens the chart's
 *   tools and `children`, the first row; `end`: what the first row has at its end, where that row is left out; `filtered`: a search or filter is on, which the button then says; `locked`: a change is being saved, the next one waits
 */
export default function PlanBar({ api, labels, views, view, onView, canAdd, locked, branches, actions, today, tools, zoom, narrow, filtered, end, children }) {
    const row = useRowFit("udgt");
    const id = useId();
    const [open, setOpen] = useState(false);
    // -NoToolbar leaves the views, which nothing else switches
    if (!tools && views.length < 2 && !narrow && !end) return null;
    const chartTools = tools && <ChartTools {...{ api, labels, branches, zoom, actions }} />;
    return (
        <>
            <div ref={row} className="udgt-bar udgt-view-bar">
                <div className="udgt-group udgt-bar-start">
                    {narrow && <Command prefix="udgt" Icon={Icon} icon="tools" label={filtered ? labels.toolsFiltered : labels.tools} className={filtered ? "udgt-filtered" : ""}
                        aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(!open)} />}
                    {tools && canAdd && <Command prefix="udgt" Icon={Icon} icon="plus" label={labels.add} aria-disabled={locked || undefined} onClick={actions.add} />}
                    {!narrow && chartTools}
                    {tools && today && <Command prefix="udgt" Icon={Icon} icon="today" label={labels.today} onClick={actions.today} />}
                </div>
                {(views.length > 1 || end) && (
                    <div className="udgt-bar-end udgt-group">
                        {views.length > 1 && (
                            <div className="udgt-group udgt-views" role="group" aria-label={labels.views}>
                                {views.map((v) => <Command prefix="udgt" Icon={Icon} key={v} icon={VIEW_ICONS[v]} label={labels[v]} aria-pressed={view === v} onClick={() => onView(v)} />)}
                            </div>
                        )}
                        {end}
                    </div>
                )}
            </div>
            {narrow && open && (
                <div id={id} className="udgt-tools">
                    {children}
                    {chartTools && <div className="udgt-bar"><div className="udgt-group">{chartTools}</div></div>}
                </div>
            )}
        </>
    );
}
