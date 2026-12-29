import React, { useEffect, useRef } from "react";
import { answerStateRequests } from "../../../shared/js/elementState.js";
import { createIcon } from "../../../shared/js/Icon.jsx";
import { ICONS } from "../../../shared/js/icons.js";
import { useFrame } from "../../../shared/js/useFrame.js";
import { barcodeLabels } from "./labels.js";

const Icon = createIcon(ICONS, "udbarcode");

function FrameButton({ icon, label, onClick }) {
    return <button type="button" className="udbarcode-button" aria-label={label} title={label} onClick={onClick}><Icon name={icon} /></button>;
}

/** Enlarge fills the window, Full screen the display. */
function Toolbar({ frame, labels, noEnlarge, noFullscreen }) {
    const full = !noFullscreen && frame.fullOk;
    if (noEnlarge && !full) return null;
    return (
        <div className="udbarcode-toolbar">
            {!noEnlarge && !frame.full && <FrameButton icon={frame.enlarged ? "reduce" : "enlarge"} label={frame.enlarged ? labels.reduce : labels.enlarge} onClick={() => frame.setEnlarged(!frame.enlarged)} />}
            {full && <FrameButton icon={frame.full ? "exitFullScreen" : "fullScreen"} label={frame.full ? labels.exitFullScreen : labels.fullScreen} onClick={frame.toggleFull} />}
        </div>
    );
}

/** The starting point: a list of the entries. Put the library in its place, and hand it props.options (-Options) unchanged. */
function Entries({ data, labels, onClick, onSelect }) {
    if (data.length === 0) return <p className="udbarcode-empty">{labels.empty}</p>;
    const select = (row, index) => {
        onSelect(index);
        // small and serializable: it arrives as $EventData in PowerShell
        if (onClick) onClick({ index, row });
    };
    return (
        <ul className="udbarcode-list">
            {data.map((row, index) => {
                const text = Object.values(row).filter((value) => value !== null).join(" · ");
                return <li key={index}>{onClick ? <button type="button" className="udbarcode-entry" onClick={() => select(row, index)}>{text}</button> : text}</li>;
            })}
        </ul>
    );
}

/** New-UDBarcode. Props are the keys of the hashtable it returns. */
export default function Barcode(props) {
    const { id, data = [], onClick, className, style, height, width, noCard } = props;
    const root = useRef(null);
    const selected = useRef(null);
    const frame = useFrame(root);
    const labels = barcodeLabels(props.locale, props.labels);

    // PSU takes only an answer given in the same call, so the value stands in a ref (elementState.js)
    useEffect(() => answerStateRequests(window.UniversalDashboard, id, () => ({ id, selected: selected.current })), [id]);

    const classes = ["udbarcode", noCard && "udbarcode-no-card", frame.enlarged && "udbarcode-enlarged", className].filter(Boolean).join(" ");
    return (
        <section id={id} ref={root} className={classes} style={{ height, width, ...style }} aria-label={labels.name}>
            <Toolbar frame={frame} labels={labels} noEnlarge={props.noEnlarge} noFullscreen={props.noFullscreen} />
            <Entries data={data} labels={labels} onClick={onClick} onSelect={(index) => { selected.current = index; }} />
        </section>
    );
}
