import React, { useEffect, useMemo, useReducer } from "react";
import { ContextMenu, Gantt as Svar, HeaderMenu, Tooltip } from "@svar-ui/react-gantt";
import { context, Locale } from "@svar-ui/react-core";
import { menuOptions } from "./menu.js";
import { dateFormat, datesOf, rangeText } from "./dates.js";
import { misfit } from "./labels.js";
import { dependencies } from "./links.js";
import TimeLines from "./TimeLines";
import { Bars, useBars } from "./useBars.js";

/*
 * SVAR's chart with its table, context menu and tooltips, each where the app's parameters
 * ask for it. SVAR's Willow components are not used: they load fonts from SVAR's server; gantt.css
 * gives its variables the module's tokens (the theme classes stand on the frame, Gantt.jsx).
 */
function TaskTip({ api, id, format, labels }) {
    // an edit changes the task under the pointer
    const [, again] = useReducer((n) => n + 1, 0);
    useEffect(() => {
        const tag = Symbol("tip");
        api.on("update-task", again, { tag });
        return () => api.detach(tag);
    }, [api]);
    const task = api.getTask(id);
    if (!task) return null;
    // SVAR's list filters itself in place
    const broken = dependencies(id, api.getState().links.map((l) => l), (other) => api.getTask(other)).before.filter((d) => d.broken);
    return (
        <div className="udgt-tip">
            <strong>{task.text}</strong>
            {task.type === "summary" && <span>{labels.summary}</span>}
            <span>{rangeText(datesOf(task), format)}</span>
            {(task.kind ?? task.type) !== "milestone" && <span>{`${labels.progress}: ${task.progress} %`}</span>}
            {broken.map((d) => <span key={d.link} className="udgt-broken">{misfit(labels, d)}</span>)}
        </div>
    );
}

/** Escape closes SVAR's menus, which listen for a click beside them only, and leaves an enlarged chart as it is. */
function useMenuEscape(host) {
    useEffect(() => {
        const doc = host.current?.ownerDocument;
        const onKey = (e) => {
            if (e.key !== "Escape" || !host.current?.closest(".udgt").querySelector(".wx-menu")) return;
            e.stopPropagation();
            for (const name of ["mousedown", "click"]) host.current.dispatchEvent(new MouseEvent(name, { bubbles: true }));
        };
        doc?.addEventListener("keydown", onKey, true);
        return () => doc?.removeEventListener("keydown", onKey, true);
    }, [host]);
}

export default function Chart({ api, svar, host, mode, words, types, labels, locale, props, can, lines, config }) {
    const { onChange, onCreate, onDelete, onLinkChange } = can;
    const bars = useBars(api, types);
    const { table } = bars;
    useEffect(() => {
        host.current?.setAttribute("data-table", table ? "shown" : "none");
    }, [host, table]);
    useEffect(() => {
        // SVAR's element that takes the keys has no name
        const layout = host.current?.querySelector(".wx-layout");
        layout?.setAttribute("role", "group");
        layout?.setAttribute("aria-label", labels.chart);
    }, [host, api, labels]);
    useMenuEscape(host);
    const readonly = !(onChange || onCreate || onDelete || onLinkChange);
    const menu = useMemo(() => menuOptions(labels, (need) => ({ onChange, onCreate, onDelete, form: onChange && props.editor !== false, paste: onCreate || onChange })[need] === true), [labels, onChange, onCreate, onDelete, props.editor]);
    const Tip = useMemo(() => {
        const format = dateFormat(locale);
        return ({ data }) => (data.task ? <TaskTip api={api} id={data.task.id} format={format} labels={labels} /> : null);
    }, [api, locale, labels]);

    let chart = <Svar init={svar.init} readonly={readonly} {...config} />;
    if (api && props.tooltip !== false) chart = <Tooltip api={api} content={Tip}>{chart}</Tooltip>;
    else chart = <div className="udgt-plain">{chart}</div>;
    if (props.columnMenu === true) chart = <HeaderMenu api={api}>{chart}</HeaderMenu>;
    if (!readonly && props.contextMenu !== false && menu.length) chart = <ContextMenu api={api} options={menu}>{chart}</ContextMenu>;
    return (
        <context.theme.Provider value={mode === "dark" ? "willow-dark" : "willow"}>
            <Locale words={words}>
                <div className="udgt-canvas"><Bars.Provider value={bars}>{chart}</Bars.Provider></div>
                {api && <TimeLines api={api} host={host} lines={lines} locale={locale} />}
            </Locale>
        </context.theme.Provider>
    );
}
