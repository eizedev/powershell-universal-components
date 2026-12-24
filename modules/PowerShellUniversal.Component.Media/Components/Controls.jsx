import React from "react";
import { fill } from "./labels.js";

const ICONS = { previous: "M15 5l-7 7 7 7", next: "M9 5l7 7-7 7", play: "M8 5l11 7-11 7z", pause: "M8 5v14M16 5v14" };

function IconButton({ icon, label, ...rest }) {
    return <button type="button" className={`udmd-button udmd-${icon}`} aria-label={label} title={label} {...rest}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[icon]} /></svg></button>;
}

// more dots than this are no help: a phone has no room for them
const MOST_DOTS = 12;

function Position({ count, index, labels, go, dots }) {
    if (!dots || count > MOST_DOTS) return <span className="udmd-count">{index + 1} / {count}</span>;
    return (
        <span className="udmd-dots">
            {Array.from({ length: count }, (_, i) => (
                <button key={i} type="button" className="udmd-dot" aria-label={fill(labels.goTo, { number: i + 1 })} aria-current={i === index ? "true" : undefined} onClick={() => go(i)}><span /></button>
            ))}
        </span>
    );
}

/** The arrows, the position as dots or as a count, and the pause button of a carousel, below its slides or over them. */
export default function Controls({ carousel, labels, count, dots, loop, autoplay }) {
    const { index, first, last, playing, go, step, toggle } = carousel;
    return (
        <div className="udmd-controls">
            <IconButton icon="previous" label={labels.previous} disabled={!loop && first} onClick={() => step(-1)} />
            <Position count={count} index={index} labels={labels} go={go} dots={dots} />
            {autoplay ? <IconButton icon={playing ? "pause" : "play"} label={playing ? labels.pause : labels.play} onClick={toggle} /> : null}
            <IconButton icon="next" label={labels.next} disabled={!loop && last} onClick={() => step(1)} />
        </div>
    );
}
