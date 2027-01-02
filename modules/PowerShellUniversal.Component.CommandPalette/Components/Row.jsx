import React, { useEffect, useRef } from "react";
import { createIcon } from "../../../shared/js/Icon.jsx";
import { ICONS } from "../../../shared/js/icons.js";
import { keysOf } from "./shortcut.js";

export const Icon = createIcon(ICONS, "udcommandpalette");

export const Keys = ({ keys }) => <span className="udcommandpalette-keys">{keys.map((key, index) => <kbd key={index}>{key}</kbd>)}</span>;

/** The keys of an entry: one after the other, such as g then s, or either of them. */
function Shortcut({ entry, then }) {
    return (
        <span className="udcommandpalette-keys">
            {entry.shortcut.map((step, index) => <React.Fragment key={index}>{index > 0 && !entry.alternatives && <span className="udcommandpalette-then">{then}</span>}<Keys keys={keysOf(step)} /></React.Fragment>)}
        </span>
    );
}

/** A longer value gets the whole width where the fields stand in columns. */
const LONG = 40;

/** The fields of -Details. */
export function Details({ details }) {
    return (
        <dl className="udcommandpalette-details">
            {details.map(({ name, value }, index) => <div key={index} className={value.length > LONG ? "udcommandpalette-long" : undefined}><dt>{name}</dt><dd>{value || "–"}</dd></div>)}
        </dl>
    );
}

/** Steps of the palette that do not look like an entry. */
const LOOKS = { retry: "step", all: "step", force: "step", key: "info" };

/** One entry of the list. `path` names the entry it belongs to, when a search brought it up. */
export function Row({ id, entry, active, path, inline, then, render, selection }) {
    const row = useRef(null);
    useEffect(() => { if (active) row.current.scrollIntoView({ block: "nearest" }); }, [active]);
    return (
        <div
            ref={row}
            id={`${id}-row-${entry.id}`}
            role="option"
            aria-selected={active}
            className={`udcommandpalette-row${active ? " udcommandpalette-active" : ""}${Object.hasOwn(LOOKS, entry.step) ? ` udcommandpalette-${LOOKS[entry.step]}` : ""}`}
            // a row that arrives under a resting mouse is not selected by it
            onPointerMove={(event) => { if (!active && (event.movementX || event.movementY)) selection.select(entry); }}
            // the field keeps the focus
            onMouseDown={(event) => event.preventDefault()}
            // the second click of a double click would take the row that came to stand here, such as the answer to a question
            onClick={(event) => event.detail < 2 && selection.click(entry, { newTab: event.ctrlKey || event.metaKey })}
        >
            <div className="udcommandpalette-row-line">
                {entry.item.icon && render && <span className="udcommandpalette-row-icon" aria-hidden="true">{render(entry.item.icon)}</span>}
                <span className="udcommandpalette-row-text">
                    <span>{path && <span className="udcommandpalette-muted">{path} › </span>}{entry.text}</span>
                    {entry.description && <span className="udcommandpalette-muted udcommandpalette-small">{entry.description}</span>}
                </span>
                {entry.hint && <span className="udcommandpalette-here"><span>{entry.hint}</span> <Keys keys={["↵"]} /></span>}
                {entry.shortcut.length > 0 && <Shortcut entry={entry} then={then} />}
                {/^https?:/i.test(entry.href) && <Icon name="open" className="udcommandpalette-muted" />}
                {entry.hasItems && <Icon name="chevronRight" className="udcommandpalette-muted" />}
            </div>
            {inline && active && entry.details.length > 0 && <Details details={entry.details} />}
        </div>
    );
}
