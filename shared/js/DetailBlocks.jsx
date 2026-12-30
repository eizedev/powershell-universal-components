import React from "react";

/*
 * The detail panel's blocks (blockData.js). `prefix` is the module's class prefix; `history` ({ title,
 * render }) draws run history blocks where the module has them. React writes every value as text; links were checked by
 * safeUrl: an app path opens in the page, an http(s) address in a new tab. An action link calls
 * -OnAction through onAction.
 */
function Links({ prefix, items, onAction }) {
    return (
        <div className={`${prefix}-chips`}>
            {items.map((item, i) => {
                if (item.action) return <button key={i} type="button" className={`${prefix}-chip`} onClick={() => onAction(item.action)}>{item.text}</button>;
                if (item.url) return <a key={i} className={`${prefix}-chip`} href={item.url} {...(item.url.startsWith("/") ? {} : { target: "_blank", rel: "noopener noreferrer" })}>{item.text}</a>;
                return <span key={i} className={`${prefix}-chip-plain`}>{item.text}</span>;
            })}
        </div>
    );
}

function Table({ prefix, block }) {
    return (
        <div className={`${prefix}-table-wrap`}>
            <table className={`${prefix}-table`}>
                <thead><tr>{block.columns.map((c, i) => <th key={i} scope="col">{c}</th>)}</tr></thead>
                <tbody>{block.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
            </table>
        </div>
    );
}

// a text up to this length, or a single link, is a field in the list at the top; a longer text is a
// paragraph of its own, as a description reads best
const FIELD_MAX = 80;
const isField = (b) => (b.kind === "text" && b.value.length <= FIELD_MAX && !b.value.includes("\n")) || (b.kind === "links" && b.items.length === 1);

export default function DetailBlocks({ prefix, blocks, onAction, history }) {
    const fields = blocks.filter(isField);
    const rest = blocks.filter((b) => !isField(b));
    const links = (b) => <Links prefix={prefix} items={b.items} onAction={onAction} />;
    return (
        <>
            {fields.length > 0 && (
                <dl className={`${prefix}-fields`}>
                    {fields.map((b, i) => <React.Fragment key={i}><dt>{b.label}</dt><dd>{b.kind === "text" ? b.value : links(b)}</dd></React.Fragment>)}
                </dl>
            )}
            {rest.map((b, i) => (
                <section key={i} className={`${prefix}-block`}>
                    {(b.label || (b.kind === "history" && history)) && <h4 className={`${prefix}-block-title`}>{b.label || history.title}</h4>}
                    {b.kind === "text" && <p className={`${prefix}-text`}>{b.value}</p>}
                    {b.kind === "list" && <ol className={`${prefix}-list`}>{b.items.map((t, j) => <li key={j}>{t}</li>)}</ol>}
                    {b.kind === "links" && links(b)}
                    {b.kind === "table" && <Table prefix={prefix} block={b} />}
                    {b.kind === "history" && b.runs.length > 0 && history?.render(b)}
                </section>
            ))}
        </>
    );
}
