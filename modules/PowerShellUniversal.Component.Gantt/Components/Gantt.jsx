import React, { useMemo, useRef, useState } from "react";
import DataBar, { FrameCommands } from "../../../shared/js/DataBar";
import { usePsuTheme } from "../../../shared/js/psuTheme.js";
import { useFrame } from "../../../shared/js/useFrame.js";
import Chart from "./Chart";
import { roadmapColumns, tableColumns } from "./columns";
import Details from "./Details";
import Icon from "./Icon";
import { fill, labelsOf, localeOf } from "./labels.js";
import PlanBar from "./PlanBar";
import { rangeOf } from "./scales.js";
import { savingText } from "./useSaving.js";
import TaskDialogs from "./TaskDialogs";
import { roadmapTasks } from "./tasks.js";
import { useChartConfig, useLines, useSync } from "./useChart.js";
import { useCommands } from "./useCommands.js";
import { useDragGuard } from "./useDragGuard.js";
import { useLinkDrag } from "./useLinkDrag.js";
import { useNarrow } from "./useNarrow.js";
import { usePlan } from "./usePlan.js";
import { HANDLERS, useAbilities, useReader } from "./useReader.js";
import { useRows } from "./useRows.js";
import { useScale } from "./useScale.js";
import { svarWords } from "./words.js";

/** What the shown view draws: the plan, or its top levels in the roadmap. */
function useShown(data, roadmap, depth) {
    return useMemo(() => {
        if (!roadmap) return data;
        const tasks = roadmapTasks(data.tasks, depth);
        const ids = new Set(tasks.map((t) => t.id));
        return { ...data, tasks, links: data.links.filter((l) => ids.has(l.source) && ids.has(l.target)) };
    }, [roadmap, data, depth]);
}

/**
 * The line at the chart: loading or a failure, an empty plan, a filter that hides everything. It stands
 * below the rows, which stay where the pointer is, and over a chart without any.
 */
function Status({ loadState, shown, whole, matches, message, labels }) {
    const empty = !shown.tasks.length;
    const text = [
        loadState && labels[loadState],
        !loadState && empty && labels.noTasks,
        matches && !matches.size && !empty && fill(labels.noMatch, { count: shown.tasks.length }),
        matches && whole.some((t) => t.lazy) && labels.notSearched,
        message
    ].filter(Boolean).join(" ");
    // always in the page, so a screen reader announces a message when it appears
    return <p className="udgt-status" role="status" data-empty={empty || matches?.size === 0 ? "" : undefined}>{text}</p>;
}

/**
 * The toolbar's first row. A phone has it behind a button (PlanBar.jsx). With nothing at its start it is left
 * out, and its end stands in the second row.
 * @returns {{dataBar: object, above: boolean, end: object | null}} the row, whether it stands above the chart, and what goes into the second one
 */
function firstRow({ props, types, reader, frame, narrow, labels, onExport }) {
    const atEnd = { prefix: "udgt", Icon, labels, formats: reader.formats, onExport, frame };
    const search = props.search === true;
    const filterTypes = props.typeFilter === true ? types : [];
    const above = !narrow && (search || filterTypes.length > 0);
    return {
        above,
        dataBar: <DataBar {...atEnd} search={search} query={reader.query} onQuery={reader.setQuery} types={filterTypes} hidden={reader.hidden} onToggle={reader.toggle} />,
        end: narrow || above ? null : <FrameCommands {...atEnd} />
    };
}

/*
 * New-UDGantt: SVAR React Gantt with a toolbar (search, type filter, export, zoom, views) and a detail
 * panel. The props are those of New-UDGantt, camelCased by PSU.
 */
export default function Gantt(props) {
    const root = useRef(null);
    const host = useRef(null);
    const frame = useFrame(root, props.panelCollapsed === true);
    const narrow = useNarrow(root);
    const theme = usePsuTheme();
    const [mounted] = useState(() => ({ tasks: props.tasks, links: props.links, now: new Date() }));
    const reader = useReader(props, root);
    const roadmap = reader.view === "roadmap";
    const locale = localeOf(props.locale);
    const labels = useMemo(() => labelsOf(props.locale, props.labels), [props.locale, props.labels]);
    const words = useMemo(() => svarWords(locale, labels), [locale, labels]);

    const rows = useRows(props, reader.saving.busy);
    const { types } = rows;
    const shown = useShown(rows.data, roadmap, Number(props.roadmapDepth) || 1);
    // the same with the edits since
    const current = roadmap ? shown : rows.current;
    const only = reader.views.length === 1;
    const columns = useMemo(() => tableColumns(roadmap ? roadmapColumns(props.columns, only) : props.columns, { types, labels, locale }), [roadmap, only, props.columns, types, labels, locale]);
    const tableWidth = columns.reduce((sum, c) => sum + c.width, 0);
    const scale = useScale({ props, host, view: reader.view, tasks: shown.tasks, taskRows: rows.taskRows, locale, labels, tableWidth });
    const { plan, api, svar, latest, resumed, switchView, draftRef, save, loadState, markers } = usePlan({ props, roadmap, rows, reader, frame, scale, labels, locale, host, mounted });
    const can = useAbilities(props, roadmap);
    const matches = useSync({ props, api, plan, shown, current, whole: rows.current, types, reader, latest, resumed, now: mounted.now, host });
    const lines = useLines(props, markers, mounted.now, labels);
    const config = useChartConfig({ props, scale, shown, columns, roadmap, taskBar: svar.taskBar });
    const commands = useCommands({ props, markers, api, plan, scale, shown, matches, reader, frame, can, roadmap, root, host, locale, labels, types, say: reader.setMessage });

    useDragGuard(host, can.onChange && Boolean(api));
    useLinkDrag(host, can.onLinkChange && Boolean(api));

    // the next change has to wait, visibly
    const locked = reader.saving.phase !== "";
    const withPanel = props.panel !== false;
    const range = rangeOf(current.tasks);
    const { dataBar, above, end } = firstRow({ props, types, reader, frame, narrow, labels, onExport: commands.onExport });
    const context = { api, svar, host, lines, config, words, types, labels, locale, props, can, mode: theme.mode };

    return (
        <div id={props.id} ref={root} className={["ud-gantt", "udgt", "wx-theme", theme.mode === "dark" ? "wx-willow-dark-theme" : "wx-willow-theme", props.className].filter(Boolean).join(" ")}
            style={props.style} data-narrow={narrow ? "" : undefined} data-enlarged={frame.enlarged ? "" : undefined} data-saving={locked ? "" : undefined} data-wx-portal-root="true" data-edit={HANDLERS.filter((h) => can[h]).join(" ")}>
            {above && dataBar}
            <div className="udgt-body" data-collapsed={frame.collapsed && withPanel ? "" : undefined} data-panel={withPanel ? undefined : "none"}>
                {/* -Height sets the height of the display row and the chart; enlarged or on the full screen they fill the frame */}
                <div className="udgt-main" style={props.height && !frame.enlarged && !frame.full ? { height: props.height } : undefined}>
                    <PlanBar api={api} labels={labels} views={reader.views} view={reader.view} onView={switchView} canAdd={can.onCreate} locked={locked} actions={commands.toolbar} tools={props.toolbar !== false} zoom={props.zoom !== false}
                        branches={current.tasks.some((t) => t.type === "summary")} today={Boolean(range && range.from <= mounted.now && range.to >= mounted.now)}
                        narrow={narrow} filtered={Boolean(reader.needle || reader.hidden.size)} end={end}>
                        {dataBar}
                    </PlanBar>
                    <div className="udgt-chart" ref={host} role="group" aria-label={labels.chart} data-view={reader.view} {...commands.chart}>
                        {config && <Chart key={reader.view} {...context} />}
                    </div>
                    <Status {...{ loadState, matches, labels }} shown={current} whole={rows.current.tasks} message={reader.message} />
                    <p className="udgt-saving" role="status">{savingText(reader.saving.phase, labels)}</p>
                    <p className="udgt-sr" role="status">{reader.saving.saved && !reader.saving.busy && !reader.message ? labels.saved : ""}</p>
                </div>
                {withPanel && <Details {...{ props, reader, api, can, types, labels, locale, locked, frame }} onShow={commands.show} />}
            </div>
            <TaskDialogs {...{ reader, types, labels, locale, plan, draftRef, save, host }} />
        </div>
    );
}
