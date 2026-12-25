import React, { useEffect, useRef } from "react";
import { useLatest } from "../../../shared/js/useLatest.js";
import { useCommands } from "./commands.js";
import { useSlot } from "./useSlot";

/**
 * What the four components have in common: they show nothing themselves, and a plain controller draws over the
 * page with driver.js. The hidden element carries the id and the app's tokens.
 * @param {object} props the component's props
 * @param {(context: { props: () => object, element: Element, showContent: Function }) => { run: Function, read: Function, update?: Function, destroy: Function }} create
 */
export function useController(props, create) {
    const root = useRef(null);
    const controller = useRef(null);
    const latest = useLatest(props);
    const [content, showContent] = useSlot(props.render);
    useEffect(() => {
        controller.current = create({ props: () => latest.current, element: root.current, showContent });
        return () => {
            controller.current.destroy();
            controller.current = null;
        };
    }, [props.id, create, latest, showContent]);
    // PSU can load the part of the page again and hand over other items or hints
    const parts = JSON.stringify([props.items, props.hints]);
    useEffect(() => {
        controller.current?.update?.();
    }, [parts]);
    useCommands(props.id, (command) => controller.current?.run(command), () => controller.current?.read() ?? null);
    return <><span ref={root} id={props.id} className="udtour" hidden />{content}</>;
}
