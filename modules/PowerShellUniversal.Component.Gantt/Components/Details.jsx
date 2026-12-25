import React, { useMemo } from "react";
import { typeOf } from "../../../shared/js/typeList.js";
import { useDetailContent } from "../../../shared/js/useDetailContent.js";
import { dependencies } from "./links.js";
import Panel from "./Panel";
import { taskPayload } from "./tasks.js";
import { linkOf } from "./useLink.js";

/** The panel of the selected task or dependency, with what its buttons do. */
export default function Details({ props, reader, api, can, types, labels, locale, locked, frame, onShow }) {
    const { selected, link } = reader;
    const detail = useDetailContent(props.detailContent, selected ? taskPayload(selected) : null);
    const needs = useMemo(() => dependencies(selected?.id, api?.getState().links.map((l) => l) ?? [], (id) => api.getTask(id)), [api, selected]);
    const actions = (Array.isArray(props.actions) ? props.actions : []).filter((a) => a && a.name);
    const close = () => {
        reader.setSelected(null);
        link.clear();
        reader.setNotice("");
    };
    return (
        <Panel id={`${props.id}-panel`} collapsed={frame.collapsed} onCollapse={frame.setCollapsed} task={selected} type={selected ? typeOf(types, selected.category) : null}
            notice={reader.notice} locked={locked} labels={labels} locale={locale} actions={actions} detail={detail} render={props.render}
            onAction={(action) => props.onAction?.({ action, task: taskPayload(selected) })}
            onEdit={can.onChange && props.editor !== false ? () => api.exec("show-editor", { id: selected.id }) : null}
            onDelete={can.onDelete ? () => api.exec("delete-task", { id: selected.id }) : null}
            needs={needs} onShow={onShow} link={linkOf(link.id, api)} onDeleteLink={() => api.exec("delete-link", { id: link.id })}
            onClose={close} />
    );
}
