import React, { useEffect } from "react";
import NumberFlow, { NumberFlowElement } from "@number-flow/react";
import { answerStateRequests } from "../../../shared/js/elementState.js";
import { useLatest } from "../../../shared/js/useLatest.js";
import Frame from "./Frame";
import { localeOf } from "./labels.js";
import { lengthOf, numberParts, trendOf } from "./numberParts.js";
import { useKeptProps } from "./useKeptProps.js";
import { useReducedMotion } from "./useReducedMotion.js";
import { useSeen } from "./useSeen.js";

/** A number that rolls to its value, or the text of a value that cannot. */
function Rolling({ value, format, locale, seen, animate, duration, trend, sign }) {
    const parts = numberParts(value, format, locale);
    if (parts.text !== undefined) return <>{parts.text}</>;
    // it starts at 0 and rolls to the value once the reader sees it
    const shown = animate && !seen ? 0 : parts.value;
    const options = { ...parts.options, ...(sign ? { signDisplay: "exceptZero" } : {}) };
    const { transformTiming } = NumberFlowElement.defaultProps;
    const timing = duration ? { ...transformTiming, duration } : transformTiming;
    // a screen reader says the value from the beginning
    return <NumberFlow value={shown} locales={locale} format={options} animated={animate} transformTiming={timing} trend={trend} aria-label={shown === parts.value ? undefined : new Intl.NumberFormat(locale, options).format(parts.value)} />;
}

// -Direction; without it, NumberFlow follows the value
const TRENDS = { up: 1, down: -1 };

const GO = "M9 6l6 6-6 6";
const ARROWS = { up: "M12 5l7 8h-4v6H9v-6H5z", down: "M12 19l-7-8h4V5h6v6h4z" };

function Change({ props, ...rolling }) {
    if (props.change === null || props.change === undefined || props.change === "") return props.changeText ? <span className="udmd-change"><span className="udmd-change-text">{props.changeText}</span></span> : null;
    const { direction, tone } = trendOf(props.change, props.lowerIsBetter);
    return (
        <span className={`udmd-change udmd-${tone}`}>
            <span className="udmd-change-value">
                {ARROWS[direction] ? <svg className="udmd-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d={ARROWS[direction]} /></svg> : null}
                <Rolling value={props.change} format={props.changeFormat || props.format} {...rolling} sign />
            </span>
            {props.changeText ? <span className="udmd-change-text">{props.changeText}</span> : null}
        </span>
    );
}

// what a script sets later
const CHANGING = ["value", "change", "changeText", "label", "text"];

/** New-UDNumber: one key figure with its label, and how it changed. */
export default function NumberTile(given) {
    const props = useKeptProps(given, CHANGING);
    const [root, seen] = useSeen();
    const latest = useLatest(props);
    const locale = localeOf(props.locale);
    const reduced = useReducedMotion();
    const animate = props.animate !== false && !reduced;
    useEffect(() => answerStateRequests(window.UniversalDashboard, props.id, () => ({ id: latest.current.id, value: latest.current.value ?? null, change: latest.current.change ?? null })), [props.id, latest]);
    const rolling = { locale, seen, animate, duration: props.duration, trend: TRENDS[props.rolls] };
    const content = (
        <>
            {props.icon ? <span className="udmd-icon" aria-hidden="true">{props.render ? props.render(props.icon) : null}</span> : null}
            <span className="udmd-number-body">
                {props.label ? <span className="udmd-label">{props.label}</span> : null}
                <span className="udmd-value" style={{ "--udmd-length": lengthOf(props, locale) }}>
                    <span className="udmd-figure">
                        {props.prefix ? <span className="udmd-affix">{props.prefix}</span> : null}
                        <Rolling value={props.value} format={props.format} {...rolling} />
                        {props.suffix ? <span className="udmd-affix">{props.suffix}</span> : null}
                    </span>
                </span>
                <Change props={props} {...rolling} />
                {props.text ? <span className="udmd-text">{props.text}</span> : null}
            </span>
            {props.onClick ? <svg className="udmd-go" viewBox="0 0 24 24" aria-hidden="true"><path d={GO} /></svg> : null}
        </>
    );
    const className = `udmd-tile udmd-size-${props.size || "medium"}`;
    return (
        <Frame props={props} kind="number">
            {props.onClick
                ? <button type="button" ref={root} className={`${className} udmd-clickable`} onClick={() => props.onClick({ id: props.id, value: props.value ?? null, label: props.label ?? null })}>{content}</button>
                : <div ref={root} className={className}>{content}</div>}
        </Frame>
    );
}
