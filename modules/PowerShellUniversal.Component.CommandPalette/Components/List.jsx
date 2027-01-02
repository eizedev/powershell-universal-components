import React from "react";
import { Icon, Row } from "./Row";

export const Spinner = () => <span className="udcommandpalette-spinner" aria-hidden="true" />;

/** The heading of a section. That of a source also says whether it still searches, and how much it found. */
function Heading({ section, labels }) {
    if (!section.heading) return null;
    return (
        <div className="udcommandpalette-heading">
            <span>{section.heading}</span>
            {section.state === "searching" && !section.quiet && <Spinner />}
            {section.state === "failed" && <span className="udcommandpalette-failed"><Icon name="x" /> {section.failed}</span>}
            {section.state === "done" && section.total > 0 && Number.isFinite(section.total) && <span className="udcommandpalette-total">{labels.count.replace("{count}", section.total)}</span>}
            {section.state === "done" && !section.rows.length && <span className="udcommandpalette-total">{labels.empty}</span>}
        </div>
    );
}

/** The sections with their rows, in place of kbar's KBarResults: that one has no place for a source that still searches. */
export function List({ id, label, sections, inside, inline, selection, labels, render }) {
    const path = (entry) => (entry.source === "item" && entry.parent && entry.parent.id !== inside?.id ? entry.parent.text : "");
    return (
        <div id={`${id}-list`} role="listbox" aria-label={label} className="udcommandpalette-list">
            {sections.map((section) => (
                <div key={section.key} role="group" className={[section.apart && "udcommandpalette-apart", section.key.startsWith("help/") && "udcommandpalette-explains"].filter(Boolean).join(" ") || undefined} aria-label={section.heading || label} aria-busy={section.state === "searching" || undefined}>
                    <Heading section={section} labels={labels} />
                    {section.rows.map((entry) => <Row key={entry.id} id={id} entry={entry} active={entry.id === selection.active?.id} path={path(entry)} inline={inline} then={labels.then} render={render} selection={selection} />)}
                </div>
            ))}
        </div>
    );
}
