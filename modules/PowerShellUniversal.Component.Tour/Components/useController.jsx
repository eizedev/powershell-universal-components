import React, { useEffect, useRef } from "react";
import { useLatest } from "../../../shared/js/useLatest.js";
import { useCommands } from "./commands.js";
import { keepController } from "./keep.js";
import { useSlot } from "./useSlot";

/**
 * What the four components have in common: they show nothing themselves, and a plain controller draws over the
 * page with driver.js. The hidden element carries the id and the app's tokens.
 * @param {object} props the component's props
 * @param {string} kind what the component is, such as "tour"
 * @param {Function} create makes its controller, see keep.js
 */
export function useController(props, kind, create) {
    const root = useRef(null);
    const kept = useRef(null);
    const latest = useLatest(props);
    const [content, showContent] = useSlot(props.render);
    useEffect(() => {
        kept.current = keepController(kind, { props: () => latest.current, element: root.current, showContent }, create);
        return () => {
            kept.current.release();
            kept.current = null;
        };
    }, [props.id, kind, create, latest, showContent]);
    // PSU can load the part of the page again and hand over other items or hints
    const parts = JSON.stringify([props.items, props.hints]);
    useEffect(() => {
        kept.current?.update(parts);
    }, [parts]);
    useCommands(props.id, (command) => kept.current?.controller.run(command), () => kept.current?.controller.read() ?? null);
    return <><span ref={root} id={props.id} className="udtour" hidden />{content}</>;
}
