import React, { useEffect, useLayoutEffect, useRef, useState } from "react";

/**
 * What stands in the field. kbar passes a text on a moment later, and a fast reader has typed the next letter by then:
 * the field keeps its own text, and takes another one only when it did not come from here.
 */
function useTyped(text, onText) {
    const [typed, setTyped] = useState(text);
    const sent = useRef([]);
    useLayoutEffect(() => {
        const at = sent.current.indexOf(text);
        sent.current = at < 0 ? [] : sent.current.slice(at + 1);
        if (at < 0) setTyped(text);
    }, [text]);
    return [typed, (value) => {
        if (onText(value) === false) return;
        sent.current.push(value);
        setTyped(value);
    }];
}

/**
 * The text field. All keys of the palette arrive here.
 * @param {{ id: string, label: string, text: string, level: string, active: object | null, canGoBack: boolean, described: string | undefined, selection: object, onText: Function, onBack: Function, onOpen: Function, onPage: Function, inputRef: Function }} props
 *   level: changes when the reader goes into an entry or back
 *   described: the id of the text that says how to search here
 */
export function SearchField({ id, label, text, level, active, canGoBack, described, selection, onText, onBack, onOpen, onPage, inputRef }) {
    const field = useRef(null);
    const [typed, type] = useTyped(text, onText);
    // who walks through the list goes on in it with the left and the right arrow; who types moves the cursor with them
    const walks = useRef(false);
    const before = useRef(level);
    useEffect(() => {
        field.current.focus();
        if (before.current !== level) walks.current = true;
        before.current = level;
    }, [level]);
    const atStart = () => field.current.selectionStart === 0 && field.current.selectionEnd === 0;
    const atEnd = () => field.current.selectionStart === typed.length && field.current.selectionEnd === typed.length;
    const does = {
        ArrowDown: () => { walks.current = true; selection.move(1); },
        ArrowUp: () => { walks.current = true; selection.move(-1); },
        PageDown: () => onPage(1),
        PageUp: () => onPage(-1),
        Enter: (event) => selection.enter({ newTab: event.ctrlKey || event.metaKey }),
        // it would leave the window
        Tab: () => {},
        // for who walks, a key with nothing to go into or back to does nothing
        ArrowRight: () => (walks.current || (active?.hasItems && atEnd()) ? active?.hasItems && void onOpen(active) : false),
        ArrowLeft: () => (walks.current || (canGoBack && atStart()) ? canGoBack && void onBack() : false),
        // who holds the key down to clear the text does not want to leave
        Backspace: (event) => (canGoBack && !typed && !event.repeat ? onBack() : false)
    };
    const press = (event) => {
        if (event.nativeEvent.isComposing) return;
        if (event.key !== "Enter") selection.forget();
        if (Object.hasOwn(does, event.key) && !((event.key.startsWith("Arrow") || event.key === "Backspace") && (event.shiftKey || event.altKey || event.ctrlKey || event.metaKey)) && does[event.key](event) !== false) event.preventDefault();
    };
    return (
        <input
            id={`${id}-search`}
            ref={(element) => { field.current = element; inputRef(element); }}
            className="udcommandpalette-input"
            role="combobox"
            aria-label={label}
            aria-expanded={Boolean(active)}
            aria-controls={`${id}-list`}
            aria-activedescendant={active ? `${id}-row-${active.id}` : undefined}
            aria-describedby={described}
            aria-autocomplete="list"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck="false"
            placeholder={label}
            value={typed}
            onChange={(event) => { walks.current = false; type(event.target.value); }}
            onPointerDown={() => { walks.current = false; }}
            onKeyDown={press}
        />
    );
}
