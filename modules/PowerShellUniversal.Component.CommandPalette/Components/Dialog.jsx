import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { KBarAnimator, KBarPositioner } from "kbar";
import { List } from "./List";
import { Details, Icon, Keys } from "./Row";
import { SearchField } from "./SearchField";
import { useSelection } from "./useSelection.js";
import { useWide } from "./useWide.js";

/** kbar gives the focus back to what had it, but asks too late: by then its own field has it. */
function useFocusBack() {
    const [opener] = useState(() => document.activeElement);
    useEffect(() => () => {
        const now = document.activeElement;
        if ((!now || now === document.body) && opener?.isConnected) opener.focus();
    }, [opener]);
}

/** Of -Style the window takes the tokens. The rest, such as a margin, is for the button in the page. */
const tokensOf = (style) => Object.fromEntries(Object.entries(style ?? {}).filter(([name]) => name.startsWith("--")));

const length = (value) => (/^\d+(\.\d+)?$/.test(String(value)) ? `${value}px` : String(value));

/** -Width and -Height as the tokens of the window. */
const sizeOf = ({ width, height }) => ({ ...(width && { "--psu-commandpalette-width": length(width) }), ...(height && { "--psu-commandpalette-list-height": length(height) }) });

function Hints({ labels, modifier }) {
    return (
        <div className="udcommandpalette-hints" aria-hidden="true">
            <span><Keys keys={["↑", "↓"]} /> {labels.move}</span>
            <span><Keys keys={["↵"]} /> {labels.choose}</span>
            <span><Keys keys={[modifier, "↵"]} /> {labels.newTab}</span>
            <span><Keys keys={["Esc"]} /> {labels.close}</span>
        </div>
    );
}

/** The details of the selected entry, beside the list. */
function Beside({ entry, labels, asideRef }) {
    // those of another entry start at their top
    useLayoutEffect(() => { asideRef.current.scrollTop = 0; }, [asideRef, entry.id]);
    return (
        <aside ref={asideRef} className="udcommandpalette-beside" aria-label={labels.details} aria-live="polite">
            <p className="udcommandpalette-beside-title">{entry.text}</p>
            {entry.details.length > 0 && <Details details={entry.details} />}
        </aside>
    );
}

/** How to search, below the empty field: each source to choose, with its prefix. */
function Tips({ sources, labels, onSource }) {
    if (!sources.length) return null;
    return (
        <div className="udcommandpalette-tips">
            <span>{labels.tip}</span>
            {sources.map(({ name, prefix }) => (
                <button key={name} type="button" tabIndex={-1} className="udcommandpalette-tip" onMouseDown={(event) => event.preventDefault()} onClick={() => onSource(name)}>
                    {name}{prefix && <kbd>{prefix}:</kbd>}
                </button>
            ))}
        </div>
    );
}

/**
 * The window over the page. kbar mounts it while the palette is open.
 * @param {{ palette: object, labels: Record<string, string>, view: object, actions: object, modifier: string }} props
 */
export function Dialog({ palette, labels, view, actions, modifier }) {
    useFocusBack();
    const { reset } = actions;
    useEffect(() => reset, [reset]);
    const { id } = palette;
    const { sections, hasDetails, inside, query, text, message, scope, tips } = view;
    const level = inside ? inside.id : scope ? `in/${scope}` : "";
    const rows = sections.flatMap((section) => section.rows);
    const selection = useSelection(rows, sections.some((section) => section.state === "searching"), level, text, actions.choose);
    const wide = useWide();
    const aside = useRef(null);
    /** Page up and page down scroll long details beside the list. */
    const turn = (step) => (aside.current ? aside.current.scrollBy({ top: step * aside.current.clientHeight * 0.8 }) : false);
    const beside = wide && palette.detailsPosition !== "Inline";
    // as long as one entry has details the list keeps its width
    const column = beside && rows.some((row) => row.details.length);
    const label = inside ? labels.placeholderInside : scope ? labels.placeholderIn.replace("{source}", () => scope) : labels.placeholder;
    return (
        <KBarPositioner className={["udcommandpalette", "udcommandpalette-layer", palette.className].filter(Boolean).join(" ")} style={{ padding: undefined, ...sizeOf(palette), ...tokensOf(palette.style) }}>
            <KBarAnimator className={`udcommandpalette-window${beside && hasDetails ? " udcommandpalette-wide" : ""}`}>
                <div role="dialog" aria-modal="true" aria-label={labels.name}>
                    <div className="udcommandpalette-field">
                        {inside || scope
                            ? <button type="button" tabIndex={-1} className="udcommandpalette-back" aria-label={`${labels.back}: ${inside ? inside.text : scope}`} title={labels.back} onClick={actions.back}><Icon name="chevronLeft" /><span className="udcommandpalette-where">{inside ? inside.text : scope}</span></button>
                            : <Icon name="search" />}
                        <SearchField id={id} label={label} text={text} level={level} active={selection.active} canGoBack={Boolean(inside || scope)} selection={selection} onText={actions.type} onBack={actions.back} onOpen={actions.open} onPage={turn} inputRef={actions.inputRef} />
                    </div>
                    {inside?.question && <p className="udcommandpalette-question" role="alert">{inside.question}</p>}
                    {tips && !text && !inside && !scope && <Tips sources={tips} labels={labels} onSource={actions.chooseSource} />}
                    <div className="udcommandpalette-body">
                        <List id={id} label={labels.name} sections={sections} inside={inside} inline={!beside} selection={selection} labels={labels} render={palette.render} />
                        {column && <Beside entry={selection.active} labels={labels} asideRef={aside} />}
                    </div>
                    <p className={`udcommandpalette-message${message === labels.empty && query.text ? "" : " udcommandpalette-hidden"}`} role="status">{message}</p>
                    {!palette.noHints && <Hints labels={labels} modifier={modifier} />}
                </div>
            </KBarAnimator>
        </KBarPositioner>
    );
}
