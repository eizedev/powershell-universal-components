import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { KBarAnimator, KBarPositioner } from "kbar";
import { List, Spinner } from "./List";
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

/** Keeps the focus in the field when the reader clicks a button of the window. */
const keepFocus = (event) => event.preventDefault();

function Hints({ labels, modifier, onHelp }) {
    return (
        <div className="udcommandpalette-hints">
            <span className="udcommandpalette-hint" aria-hidden="true"><Keys keys={["↑", "↓"]} /> {labels.move}</span>
            <span className="udcommandpalette-hint" aria-hidden="true"><Keys keys={["↵"]} /> {labels.choose}</span>
            <span className="udcommandpalette-hint" aria-hidden="true"><Keys keys={[modifier, "↵"]} /> {labels.newTab}</span>
            <span className="udcommandpalette-hint" aria-hidden="true"><Keys keys={["Esc"]} /> {labels.close}</span>
            {onHelp && <button type="button" tabIndex={-1} className="udcommandpalette-help" onMouseDown={keepFocus} onClick={onHelp}><kbd aria-hidden="true">?</kbd> {labels.help}</button>}
        </div>
    );
}

/** Below the list, where it stays in sight: the sources that still search, and those that found nothing. */
function Bar({ bar }) {
    return (
        <div className="udcommandpalette-bar">
            {bar.map(({ state, label, names, all }) => <span key={state} title={all === names ? undefined : all}>{state === "searching" && <Spinner />} {label} <span className="udcommandpalette-bar-names">{names}</span></span>)}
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

const Tip = ({ onClick, children }) => <button type="button" tabIndex={-1} className="udcommandpalette-tip" onMouseDown={keepFocus} onClick={onClick}>{children}</button>;

/** How to search, below the empty field: each source to choose, with its prefix, or what the chosen one finds. */
function Tips({ tips, labels, actions }) {
    if (tips.sources) {
        return (
            <div className="udcommandpalette-tips">
                <span>{labels.tip}</span>
                {tips.sources.map(({ name, prefix }) => <Tip key={name} onClick={() => actions.chooseSource(name)}>{name}{prefix && <kbd>{prefix}:</kbd>}</Tip>)}
            </div>
        );
    }
    return (
        <>
            {tips.description && <p className="udcommandpalette-tips">{tips.description}</p>}
            {tips.examples.length > 0 && (
                <div className="udcommandpalette-tips">
                    <span>{labels.examples}</span>
                    {tips.examples.map((example) => <Tip key={example} onClick={() => actions.type(`${tips.start}${example}`)}>{example}</Tip>)}
                </div>
            )}
        </>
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
    const { sections, hasDetails, inside, query, text, message, where, level, tips } = view;
    const rows = sections.flatMap((section) => section.rows);
    const selection = useSelection(sections, view.searching, level, text, actions.choose, view.cameFrom);
    const wide = useWide();
    const aside = useRef(null);
    /** Page up and page down scroll long details beside the list. */
    const turn = (step) => (aside.current ? aside.current.scrollBy({ top: step * aside.current.clientHeight * 0.8 }) : false);
    const beside = wide && palette.detailsPosition !== "Inline";
    // as long as one entry has details the list keeps its width
    const column = beside && rows.some((row) => row.details.length);
    const label = !where ? labels.placeholder : level.startsWith("in/") ? labels.placeholderIn.replace("{source}", () => where) : labels.placeholderInside;
    return (
        <KBarPositioner className={["udcommandpalette", "udcommandpalette-layer", palette.className].filter(Boolean).join(" ")} style={{ padding: undefined, ...sizeOf(palette), ...tokensOf(palette.style) }}>
            <KBarAnimator className={`udcommandpalette-window${beside && hasDetails ? " udcommandpalette-wide" : ""}`}>
                <div role="dialog" aria-modal="true" aria-label={labels.name}>
                    <div className="udcommandpalette-field">
                        {where
                            ? <button type="button" tabIndex={-1} className="udcommandpalette-back" aria-label={`${labels.back}: ${where}`} title={labels.back} onClick={actions.back}><Icon name="chevronLeft" /><span className="udcommandpalette-where">{where}</span></button>
                            : <Icon name="search" />}
                        <SearchField id={id} label={label} text={text} level={level} active={selection.active} canGoBack={Boolean(where)} described={tips ? `${id}-tips` : undefined} selection={selection} onText={actions.type} onBack={actions.back} onOpen={actions.open} onPage={turn} inputRef={actions.inputRef} />
                    </div>
                    {inside?.question && <p className="udcommandpalette-question" role="alert">{inside.question}</p>}
                    {tips && <div id={`${id}-tips`}><Tips tips={tips} labels={labels} actions={actions} /></div>}
                    <div className="udcommandpalette-body">
                        <List id={id} label={labels.name} sections={sections} inside={inside} inline={!beside} selection={selection} labels={labels} render={palette.render} />
                        {column && <Beside entry={selection.active} labels={labels} asideRef={aside} />}
                    </div>
                    {view.bar.length > 0 && <Bar bar={view.bar} />}
                    <p className={`udcommandpalette-message${query.text && !sections.length && !view.bar.length ? "" : " udcommandpalette-hidden"}`} role="status">{message}</p>
                    {!palette.noHints && <Hints labels={labels} modifier={modifier} onHelp={view.hasHelp && !level.startsWith("help/") ? actions.help : null} />}
                </div>
            </KBarAnimator>
        </KBarPositioner>
    );
}
