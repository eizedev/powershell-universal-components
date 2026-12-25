import React, { useMemo, useRef, useState } from "react";
import DataBar from "../../../shared/js/DataBar";
import { usePsuTheme } from "../../../shared/js/psuTheme.js";
import { typeOf } from "../../../shared/js/typeList.js";
import { useDetailContent } from "../../../shared/js/useDetailContent.js";
import { useFrame } from "../../../shared/js/useFrame.js";
import Chart from "./Chart";
import { roadmapColumns, tableColumns } from "./columns";
import Icon from "./Icon";
import { fill, labelsOf, localeOf } from "./labels.js";
import { dependencies } from "./links.js";
import Panel from "./Panel";
import PlanBar from "./PlanBar";
import { rangeOf } from "./scales.js";
import { savingText } from "./useSaving.js";
import TaskDialogs from "./TaskDialogs";
import { roadmapTasks, taskPayload } from "./tasks.js";
import { useChartConfig, useLines, useSync } from "./useChart.js";
import { useCommands } from "./useCommands.js";
import { linkOf } from "./useLink.js";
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
        return { tasks, links: data.links.filter((l) => ids.has(l.source) && ids.has(l.target)) };
    }, [roadmap, data, depth]);
}

/** The line over the chart: loading or a failure, an empty plan, a filter that hides everything. */
function statusText({ rows, shown, matches, message, labels }) {
    const empty = !shown.tasks.length;
    return [
        rows.state && labels[rows.state],
        !rows.state && empty && labels.noTasks,
        matches && !matches.size && !empty && fill(labels.noMatch, { count: shown.tasks.length }),
        message
    ].filter(Boolean).join(" ");
}

/*
 * New-UDGantt: SVAR React Gantt with a toolbar (search, type filter, export, zoom, views) and a detail
 * panel. The props are those of New-UDGantt, camelCased by PSU.
 */
export default function Gantt(props) {
    const root = useRef(null);
    const host = useRef(null);
    const frame = useFrame(root);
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
    const only = reader.views.length === 1;
    const columns = useMemo(() => tableColumns(roadmap ? roadmapColumns(props.columns, only) : props.columns, { types, labels, locale }), [roadmap, only, props.columns, types, labels, locale]);
    const tableWidth = columns.reduce((sum, c) => sum + c.width, 0);
    const scale = useScale({ props, host, view: reader.view, tasks: shown.tasks, taskRows: rows.taskRows, locale, labels, tableWidth });
    const { plan, api, svar, latest, resumed, switchView, draftRef, save } = usePlan({ props, roadmap, rows, reader, frame, scale, labels, locale, host, mounted });
    const can = useAbilities(props, roadmap);
    const matches = useSync({ props, api, plan, shown, reader, latest, resumed, now: mounted.now, host });
    const lines = useLines(props, mounted.now, labels);
    const config = useChartConfig({ props, scale, shown, columns, roadmap, taskBar: svar.taskBar });
    const commands = useCommands({ props, api, plan, scale, shown, reader, frame, can, roadmap, root, host, locale, labels, types, say: reader.setMessage });

    useLinkDrag(host, can.onLinkChange && Boolean(api));

    const { selected } = reader;
    // the next change has to wait, visibly
    const locked = reader.saving.phase !== "";
    const detail = useDetailContent(props.detailContent, selected ? taskPayload(selected) : null);
    const needs = useMemo(() => dependencies(selected?.id, api?.getState().links.map((l) => l) ?? [], (id) => api.getTask(id)), [api, selected]);
    const withPanel = props.panel !== false;
    const range = rangeOf(shown.tasks);
    const dataBar = (
        <DataBar prefix="udgt" Icon={Icon} labels={labels} search={props.search === true} query={reader.query} onQuery={reader.setQuery}
            types={props.typeFilter === true ? types : []} hidden={reader.hidden} onToggle={reader.toggle} formats={reader.formats} onExport={commands.onExport} frame={frame} />
    );
    const context = { api, svar, host, lines, config, words, labels, locale, props, can, mode: theme.mode };

    return (
        <div id={props.id} ref={root} className={["ud-gantt", "udgt", "wx-theme", theme.mode === "dark" ? "wx-willow-dark-theme" : "wx-willow-theme", props.className].filter(Boolean).join(" ")}
            style={props.style} data-narrow={narrow ? "" : undefined} data-enlarged={frame.enlarged ? "" : undefined} data-saving={locked ? "" : undefined} data-wx-portal-root="true" data-edit={HANDLERS.filter((h) => can[h]).join(" ")}>
            {!narrow && dataBar}
            <div className="udgt-body" data-collapsed={frame.collapsed && withPanel ? "" : undefined} data-panel={withPanel ? undefined : "none"}>
                {/* -Height sets the height of the display row and the chart; enlarged or on the full screen they fill the frame */}
                <div className="udgt-main" style={props.height && !frame.enlarged && !frame.full ? { height: props.height } : undefined}>
                    <PlanBar api={api} labels={labels} views={reader.views} view={reader.view} onView={switchView} canAdd={can.onCreate} locked={locked} actions={commands.toolbar} tools={props.toolbar !== false} zoom={props.zoom !== false}
                        branches={shown.tasks.some((t) => t.type === "summary")} today={Boolean(range && range.from <= mounted.now && range.to >= mounted.now)}
                        narrow={narrow} filtered={Boolean(reader.needle || reader.hidden.size)}>
                        {dataBar}
                    </PlanBar>
                    {/* always in the page, so a screen reader announces a message when it appears */}
                    <p className="udgt-status" role="status">{statusText({ rows, shown, matches, message: reader.message, labels })}</p>
                    <div className="udgt-chart" ref={host} role="group" aria-label={labels.chart} data-view={reader.view} {...commands.chart}>
                        {config && <Chart key={reader.view} {...context} />}
                    </div>
                    <p className="udgt-saving" role="status">{savingText(reader.saving.phase, labels)}</p>
                    <p className="udgt-sr" role="status">{reader.saving.saved && !reader.saving.busy ? labels.saved : ""}</p>
                </div>
                {withPanel && (
                    <Panel id={`${props.id}-panel`} collapsed={frame.collapsed} onCollapse={frame.setCollapsed} task={selected} type={selected ? typeOf(types, selected.category) : null}
                        notice={reader.notice} locked={locked} labels={labels} locale={locale} actions={(Array.isArray(props.actions) ? props.actions : []).filter((a) => a && a.name)} detail={detail} render={props.render}
                        onAction={(action) => props.onAction?.({ action, task: taskPayload(selected) })}
                        onEdit={can.onChange && props.editor !== false ? () => api.exec("show-editor", { id: selected.id }) : null}
                        onDelete={can.onDelete ? () => api.exec("delete-task", { id: selected.id }) : null}
                        needs={needs} onShow={commands.show} link={linkOf(reader.link.id, api)} onDeleteLink={() => api.exec("delete-link", { id: reader.link.id })}
                        onClose={() => { reader.setSelected(null); reader.link.clear(); reader.setNotice(""); }} />
                )}
            </div>
            <TaskDialogs {...{ reader, types, labels, locale, plan, draftRef, save, host }} />
        </div>
    );
}
