import React from "react";

/*
 * The detail panel's blocks (blocks.js). React writes every value as text; links were checked by
 * safeUrl: an app path opens in the page, an http(s) address in a new tab. An action link calls
 * -OnAction through onAction.
 */
function Links({ items, onAction }) {
    return (
        <div className="udec-chips">
            {items.map((item, i) => {
                if (item.action) return <button key={i} type="button" className="udec-chip" onClick={() => onAction(item.action)}>{item.text}</button>;
                if (item.url) return <a key={i} className="udec-chip" href={item.url} {...(item.url.startsWith("/") ? {} : { target: "_blank", rel: "noopener noreferrer" })}>{item.text}</a>;
                return <span key={i} className="udec-chip udec-chip-plain">{item.text}</span>;
            })}
        </div>
    );
}

function History({ block, labels }) {
    const max = Math.max(...block.runs.map((r) => r.value), block.planned || 0, 1);
    const unit = block.unit ? ` ${block.unit}` : "";
    return (
        <>
            <div className="udec-history" role="img" aria-label={block.runs.map((r) => `${r.label} ${r.value}${unit}${r.state === "failed" ? `, ${labels.failed}` : ""}`).join("; ")}>
                {block.planned !== null && <span className="udec-history-planned" style={{ bottom: `${(block.planned / max) * 100}%` }} title={`${labels.planned} ${block.planned}${unit}`} />}
                {block.runs.map((r, i) => (
                    <span key={i} className={`udec-history-bar udec-history-${r.state}`} style={{ height: `${(r.value / max) * 100}%` }} title={`${r.label} ${r.value}${unit}${r.state === "failed" ? `, ${labels.failed}` : ""}`} />
                ))}
            </div>
            {block.runs.length > 1 && <div className="udec-history-axis"><span>{block.runs[0].label}</span><span>{block.runs[block.runs.length - 1].label}</span></div>}
        </>
    );
}

function Table({ block }) {
    return (
        <div className="udec-table-wrap">
            <table className="udec-table">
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

function historyTitle(b, labels) {
    if (!b.runs.length) return b.label;
    const unit = b.unit ? ` ${b.unit}` : "";
    const mean = Math.round(b.runs.reduce((sum, r) => sum + r.value, 0) / b.runs.length);
    return `${b.label || labels.runs} · Ø ${mean}${unit}${b.planned !== null ? `, ${labels.planned} ${b.planned}${unit}` : ""}`;
}

export default function Blocks({ blocks, labels, onAction }) {
    const fields = blocks.filter(isField);
    const rest = blocks.filter((b) => !isField(b));
    const links = (b) => <Links items={b.items} onAction={onAction} />;
    return (
        <>
            {fields.length > 0 && (
                <dl className="udec-fields">
                    {fields.map((b, i) => <React.Fragment key={i}><dt>{b.label}</dt><dd>{b.kind === "text" ? b.value : links(b)}</dd></React.Fragment>)}
                </dl>
            )}
            {rest.map((b, i) => (
                <section key={i} className="udec-block">
                    {(b.label || b.kind === "history") && <h4 className="udec-block-title">{b.kind === "history" ? historyTitle(b, labels) : b.label}</h4>}
                    {b.kind === "text" && <p className="udec-text">{b.value}</p>}
                    {b.kind === "list" && <ol className="udec-list">{b.items.map((t, j) => <li key={j}>{t}</li>)}</ol>}
                    {b.kind === "links" && links(b)}
                    {b.kind === "table" && <Table block={b} />}
                    {b.kind === "history" && <History block={b} labels={labels} />}
                </section>
            ))}
        </>
    );
}
