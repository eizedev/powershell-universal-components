import React from "react";
import Icon from "./Icon";
import { Command } from "../../../shared/js/DataBar";
import { VIEW_ICON } from "./icons.js";
import { useRowFit } from "../../../shared/js/useRowFit.js";

/*
 * The toolbar's second row, over the calendar beside the panel's head: back, forward and Today, the
 * period's title in the middle, the views at the end. It drives EventCalendar through useNavigation.js.
 * The first row, over calendar and panel, is shared/js/DataBar.jsx, which also says what a narrow row
 * hides; Today keeps its text.
 */

export default function ViewBar({ labels, nav, views, go }) {
    const row = useRowFit("udec");
    return (
        <div ref={row} className="udec-bar udec-view-bar">
            <div className="udec-group udec-bar-start">
                <button type="button" className="udec-button udec-command udec-icon-only" aria-label={nav?.prev} data-tip={nav?.prev} onClick={go.prev}>
                    <Icon name="chevronLeft" className="udec-flip" />
                </button>
                <button type="button" className="udec-button udec-command udec-icon-only" aria-label={nav?.next} data-tip={nav?.next} onClick={go.next}>
                    <Icon name="chevronRight" className="udec-flip" />
                </button>
                {/* off while the shown period holds today, as EventCalendar's own button was */}
                <Command prefix="udec" Icon={Icon} icon="today" label={labels.today} className="udec-today" disabled={nav?.hasToday} onClick={go.today} />
            </div>
            <h2 className="udec-title">{nav?.title}</h2>
            <div className="udec-bar-end udec-group">
                {views.length > 1 && (
                    <div className="udec-group udec-views" role="group" aria-label={labels.views}>
                        {views.map((v) => (
                            <Command prefix="udec" Icon={Icon} key={v} icon={VIEW_ICON[v]} label={labels[v]} aria-pressed={nav?.view === v} onClick={() => go.view(v)} />
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
