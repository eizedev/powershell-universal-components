import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ReactCompareSlider, useReactCompareSliderContext } from "react-compare-slider";
import { answerStateRequests } from "../../../shared/js/elementState.js";
import { createHandOver } from "../../../shared/js/handOver.js";
import Frame from "./Frame";
import { labelsOf } from "./labels.js";
import Picture from "./Picture";
import { mediaSource } from "./sources.js";
import { useSetElement } from "./useSetElement.js";

function Side({ address, alt, label, side, props, labels }) {
    return (
        <div className="udmd-side">
            <Picture className="udmd-side-image" source={mediaSource(address, props.allowedUrl, document.baseURI)} alt={alt || label} note={labels.blocked} eager />
            {label ? <span className={`udmd-side-label udmd-side-${side}`}>{label}</span> : null}
        </div>
    );
}

/**
 * The line and its grip. The slider around it is the library's, which names it in English only. Only what
 * stands in the slider can move it, so the handle hands that function out.
 */
function Handle({ vertical, label, connect }) {
    const line = useRef(null);
    const { setPosition } = useReactCompareSliderContext();
    useLayoutEffect(() => connect(setPosition), [connect, setPosition]);
    useLayoutEffect(() => line.current?.closest("[role=slider]")?.setAttribute("aria-label", label), [label]);
    return (
        <span ref={line} className={`udmd-handle${vertical ? " udmd-handle-vertical" : ""}`}>
            <span className="udmd-handle-grip"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l-6 6 6 6M15 6l6 6-6 6" /></svg></span>
        </span>
    );
}

// PSU remounts the component on a light/dark switch and when a modal opens: the reader's place stays
const handOver = createHandOver();

/** The line's place: where the command puts it, where the reader leaves it, and what moves it. */
function usePlace(id, start) {
    const [first, setFirst] = useState(start);
    const at = useRef(start);
    const given = useRef(start);
    const slider = useRef(null);
    const move = useCallback((position) => {
        at.current = position;
        slider.current?.(position);
        // PSU's Paper may draw the slider later than the component around it: it then begins here
        queueMicrotask(() => setFirst(position));
    }, []);
    const connect = useCallback((setPosition) => { slider.current = setPosition; }, []);
    useEffect(() => {
        const kept = handOver.take(id);
        if (kept !== null) move(kept);
        const keep = () => handOver.give(id, at.current);
        return keep;
    }, [id, move]);
    useSetElement(id, "position", (position) => { if (Number.isFinite(Number(position))) move(Number(position)); });
    // another -Position from the command, such as in a New-UDDynamic
    useEffect(() => {
        if (given.current === start) return;
        given.current = start;
        move(start);
    }, [start, move]);
    useEffect(() => answerStateRequests(window.UniversalDashboard, id, () => ({ id, position: Math.round(at.current) })), [id]);
    // the same function each time: with another one, the slider goes back to where it began
    const moved = useCallback((position) => { at.current = position; }, []);
    return { first, connect, moved };
}

/** New-UDImageCompare: two pictures over each other, with a divider the reader moves. */
export default function ImageCompare(props) {
    const labels = labelsOf(props.locale, props.labels);
    const start = Number.isFinite(Number(props.position ?? 50)) ? Number(props.position ?? 50) : 50;
    const { first, connect, moved } = usePlace(props.id, start);
    return (
        <Frame props={props} kind="compare" flush>
            <div className={`udmd-stage${props.height ? " udmd-fixed" : ""}`} style={props.height ? { "--udmd-height": props.height } : undefined}>
                <ReactCompareSlider
                    className={`udmd-slider${props.vertical ? " udmd-slider-vertical" : ""}`} defaultPosition={first} portrait={Boolean(props.vertical)}
                    // the library sets its own on the element, which wins over a stylesheet
                    style={{ width: "100%", maxHeight: props.height ? "none" : "var(--udmd-max-height)" }} 
                    // without -HandleOnly the library decides: on a touch screen only the grip, so that a finger still scrolls the page
                    onlyHandleDraggable={props.handleOnly || undefined} changePositionOnHover={Boolean(props.moveOnHover)} keyboardIncrement={`${props.keyboardStep ?? 5}%`}
                    onPositionChange={moved} handle={<Handle vertical={props.vertical} label={labels.divider} connect={connect} />}
                    itemOne={<Side address={props.before} alt={props.beforeAlt} label={props.beforeLabel || labels.before} side="before" props={props} labels={labels} />}
                    itemTwo={<Side address={props.after} alt={props.afterAlt} label={props.afterLabel || labels.after} side="after" props={props} labels={labels} />}
                />
            </div>
        </Frame>
    );
}
