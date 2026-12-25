import React, { useMemo } from "react";
import { ContextMenu, Editor, Gantt as Svar, HeaderMenu, Tooltip } from "@svar-ui/react-gantt";
import { context, Locale } from "@svar-ui/react-core";
import { editorBar, editorItems, menuOptions } from "./menu.js";
import { dateFormat, datesOf, rangeText } from "./dates.js";
import TimeLines from "./TimeLines";

/*
 * SVAR's chart with its table, context menu, tooltips and edit form, each where the app's parameters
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
        </div>
    );
}

export default function Chart({ api, svar, host, mode, words, labels, locale, types, props, can, lines, config }) {
    const { onChange, onCreate, onDelete, onLinkChange } = can;
    const readonly = !(onChange || onCreate || onDelete || onLinkChange);
    const menu = useMemo(() => menuOptions(labels, (need) => ({ onChange, onCreate, onDelete, form: onChange && props.editor !== false, paste: onCreate || onChange })[need] === true), [labels, onChange, onCreate, onDelete, props.editor]);
    const items = useMemo(() => editorItems(labels, types, onLinkChange, config.durationUnit === "hour"), [labels, types, onLinkChange, config.durationUnit]);
    const bar = useMemo(() => editorBar(labels), [labels]);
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
                {chart}
                {api && onChange && props.editor !== false && <Editor api={api} items={items} topBar={false} bottomBar={bar} autoSave={false} placement="modal" focus />}
                {api && <TimeLines api={api} host={host} lines={lines} />}
            </Locale>
        </context.theme.Provider>
    );
}
