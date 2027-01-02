// The command palette for the documentation site, loaded only on pages that show one (a lazy chunk of charts.js).
// Its stylesheet goes into the page as the event calendar's does.
import moduleStyles from "../../../modules/PowerShellUniversal.Component.CommandPalette/Components/commandpalette.css";
import { stillFits } from "../../../modules/PowerShellUniversal.Component.CommandPalette/Components/entries.js";

export { default } from "../../../modules/PowerShellUniversal.Component.CommandPalette/Components/CommandPalette.jsx";
export const pageStyles = [moduleStyles];

const wait = (milliseconds) => new Promise((resolve) => { setTimeout(resolve, milliseconds); });
const childrenOf = (item) => [item.items ?? []].flat();

/**
 * What the server does in an app. The searches of the example ran while the site was built; the palette gets those of
 * their hits that fit. A page or a script of the app does not exist here, so the reader sees what would happen.
 * @param {object} props the props New-UDCommandPalette returned
 * @param {Record<string, { items: object[], milliseconds: number }>} answers by the prop of the search
 * @param {{ event: (name: string, data: object) => void, link: (address: string) => void }} show
 */
export function standIns(props, answers = {}, show) {
    const scripts = {};
    const does = [];
    // gives an entry of the app a prop, and a hit a number, in place of the address or the script it has
    const standIn = (item, give, parent = null) => {
        const { href, onClick, run, ...rest } = item;
        const isPage = href?.startsWith("/");
        const act = isPage ? () => show.link(href) : () => show.event("-OnClick", { Name: item.name ?? item.text, Text: item.text, Parent: parent });
        return {
            ...rest,
            ...(href && !isPage && { href }),
            ...((isPage || onClick || run) && give(act)),
            ...(item.items && { items: childrenOf(item).map((child) => standIn(child, give, item.name ?? item.text)) })
        };
    };
    const asProp = (act) => {
        const name = `standIn${Object.keys(scripts).length}`;
        scripts[name] = async () => act();
        return { onClick: name };
    };
    const asNumber = (act) => ({ run: String(does.push(act) - 1) });

    const searches = Object.fromEntries(Object.entries(answers).map(([prop, { items, milliseconds }]) => {
        const hits = items.map((item) => standIn(item, asNumber));
        return [prop, async ({ text }) => {
            await wait(milliseconds);
            return [{ state: "done", items: hits.filter((hit) => stillFits(hit, text.slice(1))) }];
        }];
    }));
    const items = [props.items ?? []].flat().map((item) => standIn(item, asProp));
    // several palettes stand on one page, and the site's own search has Ctrl+K
    return { items, ...scripts, ...searches, onRun: async ({ run }) => does[run](), noShortcut: true };
}
