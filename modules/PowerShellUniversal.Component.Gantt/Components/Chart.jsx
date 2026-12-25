import React, { useEffect, useMemo } from "react";
import { ContextMenu, Gantt as Svar, HeaderMenu, Tooltip } from "@svar-ui/react-gantt";
import { context, Locale } from "@svar-ui/react-core";
import { menuOptions } from "./menu.js";
import { dateFormat, datesOf, rangeText } from "./dates.js";
import TimeLines from "./TimeLines";
import { TableShown, useTable } from "./useTable.js";

/*
 * SVAR's chart with its table, context menu and tooltips, each where the app's parameters
 * ask for it. SVAR's Willow components are not used: they load fonts from SVAR's server; gantt.css
 * gives its variables the module's tokens (the theme classes stand on the frame, Gantt.jsx).
 */
function TaskTip({ data, format, labels }) {
    const task = data.task;
    if (!task) return null;
    return (
        <div className="udgt-tip">
            <strong>{task.text}</strong>
            <span>{rangeText(datesOf(task), format)}</span>
            {(task.kind ?? task.type) !== "milestone" && <span>{`${labels.progress}: ${task.progress} %`}</span>}
            {task.broken && <span className="udgt-broken">{labels.brokenTask}</span>}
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

export default function Chart({ api, svar, host, mode, words, labels, locale, props, can, lines, config }) {
    const { onChange, onCreate, onDelete, onLinkChange } = can;
    const table = useTable(api);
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
        return ({ data }) => <TaskTip data={data} format={format} labels={labels} />;
    }, [locale, labels]);

    let chart = <Svar init={svar.init} readonly={readonly} {...config} />;
    if (api && props.tooltip !== false) chart = <Tooltip api={api} content={Tip}>{chart}</Tooltip>;
    else chart = <div className="udgt-plain">{chart}</div>;
    if (props.columnMenu === true) chart = <HeaderMenu api={api}>{chart}</HeaderMenu>;
    if (!readonly && props.contextMenu !== false && menu.length) chart = <ContextMenu api={api} options={menu}>{chart}</ContextMenu>;
    return (
        <context.theme.Provider value={mode === "dark" ? "willow-dark" : "willow"}>
            <Locale words={words}>
                <div className="udgt-canvas"><TableShown.Provider value={table}>{chart}</TableShown.Provider></div>
                {api && <TimeLines api={api} host={host} lines={lines} />}
            </Locale>
        </context.theme.Provider>
    );
}
