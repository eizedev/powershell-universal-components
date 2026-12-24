import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ReactCompareSlider } from "react-compare-slider";
import { answerStateRequests } from "../../../shared/js/elementState.js";
import { createHandOver } from "../../../shared/js/handOver.js";
import Frame from "./Frame";
import { labelsOf } from "./labels.js";
import Picture from "./Picture";
import { mediaSource } from "./sources.js";

function Side({ address, alt, label, side, props, labels }) {
    return (
        <div className="udmd-side">
            <Picture className="udmd-side-image" source={mediaSource(address, props.allowedUrl, document.baseURI)} alt={alt || label} missing={labels.blocked} eager />
            {label ? <span className={`udmd-side-label udmd-side-${side}`}>{label}</span> : null}
        </div>
    );
}

/** The line and its grip. The slider around it is the library's, which names it in English only. */
function Handle({ vertical, label }) {
    const line = useRef(null);
    useLayoutEffect(() => line.current?.closest("[role=slider]")?.setAttribute("aria-label", label), [label]);
    return (
        <span ref={line} className={`udmd-handle${vertical ? " udmd-handle-vertical" : ""}`}>
            <span className="udmd-handle-grip"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l-6 6 6 6M15 6l6 6-6 6" /></svg></span>
        </span>
    );
}

// PSU remounts the component on a light/dark switch and when a modal opens: the reader's place stays
const handOver = createHandOver();

/** Where the line begins, with a new key each time the app or a remount moves it, and where the reader left it. */
function usePlace(id, start) {
    const at = useRef(start);
    const given = useRef(start);
    const [place, setPlace] = useState({ position: start, key: 0 });
    const move = (position) => {
        at.current = position;
        setPlace((before) => ({ position, key: before.key + 1 }));
    };
    useEffect(() => {
        const kept = handOver.take(id);
        if (kept !== null) queueMicrotask(() => move(kept));
        const keep = () => handOver.give(id, at.current);
        return keep;
    }, [id]);
    useEffect(() => {
        if (given.current === start) return;
        given.current = start;
        move(start);
    }, [start]);
    return { place, at: useCallback(() => at.current, []), moved: (position) => { at.current = position; } };
}

/** New-UDImageCompare: two pictures over each other, with a divider the reader moves. */
export default function ImageCompare(props) {
    const labels = labelsOf(props.locale, props.labels);
    const start = Number.isFinite(Number(props.position ?? 50)) ? Number(props.position ?? 50) : 50;
    const { place, at, moved } = usePlace(props.id, start);
    useEffect(() => answerStateRequests(window.UniversalDashboard, props.id, () => ({ id: props.id, position: Math.round(at()) })), [props.id, at]);
    return (
        <Frame props={props} kind="compare" flush>
            <div className={`udmd-stage${props.height ? " udmd-fixed" : ""}`} style={props.height ? { "--udmd-height": props.height } : undefined}>
                <ReactCompareSlider
                    key={place.key} className={`udmd-slider${props.vertical ? " udmd-slider-vertical" : ""}`} defaultPosition={place.position} portrait={Boolean(props.vertical)}
                    // the library sets its own on the element, which wins over a stylesheet
                    style={{ width: "100%", maxHeight: props.height ? "none" : "var(--udmd-max-height)" }} onlyHandleDraggable={false}
                    onPositionChange={moved} handle={<Handle vertical={props.vertical} label={labels.divider} />}
                    itemOne={<Side address={props.before} alt={props.beforeAlt} label={props.beforeLabel || labels.before} side="before" props={props} labels={labels} />}
                    itemTwo={<Side address={props.after} alt={props.afterAlt} label={props.afterLabel || labels.after} side="after" props={props} labels={labels} />}
                />
            </div>
        </Frame>
    );
}
