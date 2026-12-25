import React, { useEffect, useId, useRef, useState } from "react";

/*
 * The Export button and its menu, the menu button pattern of WAI-ARIA as pivotkit's toolbar menus have
 * it: Enter, Space or the down arrow open it on its first format, the up arrow on its last; the arrows,
 * Home and End move between the formats; Escape or Tab closes it and puts the focus back on the button
 * (and nothing else: an enlarged component stays enlarged); a click elsewhere closes it. The menu sits
 * inside the frame, so it stays visible enlarged and on the full screen. `prefix` is the module's class
 * prefix, `Icon` its icon component (Icon.jsx).
 */
/**
 * Under the button, from its start; moved towards the start where the frame (overflow: clip) would cut
 * the menu off at its end, but never past the frame's start. A layout step from measured sizes.
 */
function placeInFrame(menu, button, prefix) {
    const frame = button?.closest(`.${prefix}`)?.getBoundingClientRect();
    if (!menu || !frame) return;
    const at = button.getBoundingClientRect();
    const width = menu.getBoundingClientRect().width;
    const shift = Math.max(frame.left - at.left, Math.min(0, frame.right - at.left - width));
    menu.style.left = `${shift}px`;
}

export default function ExportMenu({ prefix, Icon, labels, formats, onExport }) {
    const [open, setOpen] = useState(null);
    const button = useRef(null);
    const menu = useRef(null);
    const id = useId();
    const items = () => [...(menu.current?.querySelectorAll('[role="menuitem"]') ?? [])];
    const close = (refocus) => {
        setOpen(null);
        if (refocus) button.current?.focus();
    };
    // open: "first" or "last", the format that takes the focus
    useEffect(() => {
        if (!open) return undefined;
        placeInFrame(menu.current, button.current, prefix);
        const list = items();
        (open === "last" ? list[list.length - 1] : list[0])?.focus();
        const away = (e) => {
            if (!menu.current?.contains(e.target) && !button.current?.contains(e.target)) setOpen(null);
        };
        document.addEventListener("pointerdown", away);
        return () => document.removeEventListener("pointerdown", away);
    }, [open, prefix]);
    const onButtonKey = (e) => {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setOpen(e.key === "ArrowUp" ? "last" : "first");
        }
    };
    const onMenuKey = (e) => {
        const list = items();
        const at = list.indexOf(document.activeElement);
        const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: list.length - 1 }[e.key];
        if (to !== undefined) {
            e.preventDefault();
            list[(to + list.length) % list.length]?.focus();
        } else if (e.key === "Escape") {
            // the frame's own Escape (useFrame.js) leaves Enlarge only when nothing took the key
            e.preventDefault();
            close(true);
        } else if (e.key === "Tab") {
            // as pivotkit's menus: the focus goes back to the button, where Tab goes on from
            e.preventDefault();
            close(true);
        }
    };
    return (
        <div className={`${prefix}-export`}>
            <button ref={button} type="button" className={`${prefix}-button ${prefix}-command`} aria-haspopup="menu" aria-expanded={Boolean(open)} aria-controls={open ? id : undefined} data-tip={labels.export}
                onClick={() => (open ? close(false) : setOpen("first"))} onKeyDown={onButtonKey}>
                <Icon name="download" />
                <span className={`${prefix}-label`}>{labels.export}</span>
                <Icon name="chevronDown" className={`${prefix}-caret`} />
            </button>
            {open && (
                <div ref={menu} id={id} role="menu" aria-label={labels.export} className={`${prefix}-menu`} onKeyDown={onMenuKey}>
                    {formats.map((f) => (
                        <button key={f} type="button" role="menuitem" tabIndex={-1} className={`${prefix}-menu-item`} aria-labelledby={`${id}-${f}-name`} aria-describedby={`${id}-${f}`}
                            onClick={() => { close(true); onExport(f); }}>
                            <span id={`${id}-${f}-name`} className={`${prefix}-menu-name`}>{f.toUpperCase()}</span>
                            <span id={`${id}-${f}`} className={`${prefix}-menu-hint`}>{labels[`export${f[0].toUpperCase()}${f.slice(1)}`]}</span>
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
