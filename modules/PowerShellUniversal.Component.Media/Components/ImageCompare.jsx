import React, { useEffect, useLayoutEffect, useRef } from "react";
import { ReactCompareSlider } from "react-compare-slider";
import { answerStateRequests } from "../../../shared/js/elementState.js";
import Frame from "./Frame";
import { labelsOf } from "./labels.js";
import { mediaSource } from "./sources.js";

function Side({ address, alt, label, side, props, labels }) {
    const source = mediaSource(address, props.allowedUrl, document.baseURI);
    return (
        <div className="udmd-side">
            {source ? <img className="udmd-side-image" src={source} alt={alt || label || ""} draggable="false" /> : <div className="udmd-missing">{alt || labels.blocked}</div>}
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

/** New-UDImageCompare: two pictures over each other, with a divider the reader moves. */
export default function ImageCompare(props) {
    const labels = labelsOf(props.locale, props.labels);
    const start = Number.isFinite(Number(props.position ?? 50)) ? Number(props.position ?? 50) : 50;
    const at = useRef(start);
    useEffect(() => answerStateRequests(window.UniversalDashboard, props.id, () => ({ id: props.id, position: Math.round(at.current) })), [props.id]);
    return (
        <Frame props={props} kind="compare" flush>
            <div className={`udmd-stage${props.height ? " udmd-fixed" : ""}`} style={props.height ? { "--udmd-height": props.height } : undefined}>
                <ReactCompareSlider
                    key={start} className={`udmd-slider${props.vertical ? " udmd-slider-vertical" : ""}`} defaultPosition={start} portrait={Boolean(props.vertical)}
                    // the library sets its own on the element, which wins over a stylesheet
                    style={{ width: "100%", maxHeight: props.height ? "none" : "var(--udmd-max-height)" }} onlyHandleDraggable={false}
                    onPositionChange={(position) => { at.current = position; }} handle={<Handle vertical={props.vertical} label={labels.divider} />}
                    itemOne={<Side address={props.before} alt={props.beforeAlt} label={props.beforeLabel || labels.before} side="before" props={props} labels={labels} />}
                    itemTwo={<Side address={props.after} alt={props.afterAlt} label={props.afterLabel || labels.after} side="after" props={props} labels={labels} />}
                />
            </div>
        </Frame>
    );
}
