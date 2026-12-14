import React, { useLayoutEffect, useRef, useState } from "react";
import { labelShown, labelStep, runForKey } from "./historyAxis.js";

/*
 * The run history block (New-UDEventCalendarHistory): one bar per run, answering "how long did the
 * last runs take against the plan, and which failed?". Its title states that question (the block's
 * label, or labels.runs); a legend names the states, the planned line carries its value, each bar shows
 * a tip with its date, value and state on hover and on keyboard focus, and the date labels thin out to
 * what fits the width. The bars are one Tab stop: it lands on the newest run, and the arrow keys, Home
 * and End move between the runs (roving tabindex). Each state has its own fill (eventcalendar.css), so it does not rest on colour.
 */

function useLabelStep(axis, count) {
    const [step, setStep] = useState(1);
    useLayoutEffect(() => {
        const el = axis.current;
        if (!el) return undefined;
        const measure = () => {
            const widest = Math.max(0, ...[...el.children].map((c) => c.scrollWidth));
            setStep(labelStep(count, el.clientWidth, widest, parseFloat(getComputedStyle(el).columnGap) || 0));
        };
        measure();
        const observer = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
        observer?.observe(el);
        return () => observer?.disconnect();
    }, [axis, count]);
    return step;
}

export default function History({ block, labels }) {
    const [active, setActive] = useState(-1);
    const axis = useRef(null);
    const bars = useRef(null);
    const runCount = block.runs.length;
    // the bar that holds the Tab stop: the newest run until the reader moves
    const [current, setCurrent] = useState(runCount - 1);
    const stop = Math.min(current, runCount - 1);
    const runs = block.runs;
    const step = useLabelStep(axis, runs.length);
    const max = runs.reduce((m, r) => Math.max(m, r.value), Math.max(block.planned || 0, 1));
    const unit = block.unit ? ` ${block.unit}` : "";
    const stateText = { ok: labels.ok, slow: labels.slow, failed: labels.failed };
    const text = (r) => `${r.label}: ${r.value}${unit}, ${stateText[r.state] || r.state}`;
    const states = ["ok", "slow", "failed"].filter((s) => runs.some((r) => r.state === s));
    const mean = Math.round(runs.reduce((sum, r) => sum + r.value, 0) / runs.length);
    const n = runs.length;
    // the tip of a bar near an edge opens towards the middle, so it stays inside the panel
    const tipPlace = (i) => (i < n / 3 ? { insetInlineStart: `${(i / n) * 100}%` } : i >= (2 * n) / 3 ? { insetInlineEnd: `${((n - 1 - i) / n) * 100}%` } : { insetInlineStart: `${((i + 0.5) / n) * 100}%` });
    return (
        <figure className="udec-history-figure">
            <p className="udec-history-summary">{`${labels.average} ${mean}${unit}${block.planned !== null ? ` · ${labels.planned} ${block.planned}${unit}` : ""}`}</p>
            <ul className="udec-history-legend">
                {states.map((s) => <li key={s}><i className={`udec-history-key udec-history-${s}`} aria-hidden="true" />{stateText[s]}</li>)}
                {block.planned !== null && <li><i className="udec-history-key udec-history-key-planned" aria-hidden="true" />{labels.planned}</li>}
            </ul>
            <div className="udec-history" role="list" aria-label={block.label || labels.runs} ref={bars}>
                {block.planned !== null && (
                    <span className="udec-history-planned" style={{ bottom: `${(block.planned / max) * 100}%` }}>
                        <span aria-hidden="true">{`${labels.planned} ${block.planned}${unit}`}</span>
                    </span>
                )}
                {runs.map((r, i) => (
                    <span key={i} role="listitem" tabIndex={i === stop ? 0 : -1} aria-label={text(r)}
                        className={`udec-history-run udec-history-${r.state}`} style={{ height: `${(r.value / max) * 100}%` }}
                        onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(-1)}
                        onFocus={() => { setActive(i); setCurrent(i); }} onBlur={() => setActive(-1)}
                        onKeyDown={(e) => {
                            if (e.key === "Escape" && active >= 0) { e.preventDefault(); setActive(-1); return; }
                            const next = runForKey(e.key, i, n);
                            if (next === null) return;
                            e.preventDefault();
                            bars.current?.querySelectorAll(".udec-history-run")[next]?.focus();
                        }} />
                ))}
                {active >= 0 && active < n && (
                    <span className={`udec-history-tip${active >= n / 3 && active < (2 * n) / 3 ? " udec-history-tip-center" : ""}`} role="tooltip" style={tipPlace(active)}>{text(runs[active])}</span>
                )}
            </div>
            <div className="udec-history-axis" ref={axis} aria-hidden="true">
                {runs.map((r, i) => <span key={i} {...(labelShown(i, n, step) ? {} : { "data-hidden": "" })}>{r.label}</span>)}
            </div>
        </figure>
    );
}
