import React from "react";
import { fill } from "./labels.js";

const ICONS = { previous: "M15 5l-7 7 7 7", next: "M9 5l7 7-7 7", play: "M8 5l11 7-11 7z", pause: "M8 5v14M16 5v14" };

function IconButton({ icon, label, ...rest }) {
    return <button type="button" className={`udmd-button udmd-${icon}`} aria-label={label} title={label} {...rest}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[icon]} /></svg></button>;
}

// more dots than this are no help: a phone has no room for them
const MOST_DOTS = 12;

function Position({ count, carousel, labels, dots }) {
    const { index, until, position, positions, go } = carousel;
    if (!dots || positions > MOST_DOTS) return <span className="udmd-count">{until > index ? `${index + 1}–${until + 1}` : index + 1} / {count}</span>;
    return (
        <span className="udmd-dots">
            {Array.from({ length: positions }, (_, i) => (
                <button key={i} type="button" className="udmd-dot" aria-label={fill(labels.goTo, { number: i + 1 })} aria-current={i === position ? "true" : undefined} onClick={() => go(i)}><span /></button>
            ))}
        </span>
    );
}

/** The arrows, the position as dots or as a count, and the pause button of a carousel, below its slides or over them; with -Controls None only the pause button, which moving slides must have. */
export default function Controls({ carousel, labels, count, dots, loop, autoplay, only }) {
    const { first, last, playing, step, toggle } = carousel;
    const pause = autoplay ? <IconButton icon={playing ? "pause" : "play"} label={playing ? labels.pause : labels.play} onClick={toggle} /> : null;
    if (only === "pause") return <div className="udmd-controls">{pause}</div>;
    return (
        <div className="udmd-controls">
            <IconButton icon="previous" label={labels.previous} disabled={!loop && first} onClick={() => step(-1)} />
            <Position count={count} carousel={carousel} labels={labels} dots={dots} />
            {pause}
            <IconButton icon="next" label={labels.next} disabled={!loop && last} onClick={() => step(1)} />
        </div>
    );
}
