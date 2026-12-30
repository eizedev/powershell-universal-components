import { library } from "./library.js";

/**
 * The controller of a component. It lives beside the React component and not in it: PSU mounts a component
 * again in the same task (a modal opens, the theme changes), and what the reader has open has to stay.
 * @param {string} kind what the component is, such as "tour"
 * @param {{ props: () => object, element: Element, showContent: Function }} place the component on the page
 * @param {(context: { props: () => object, element: () => Element, showContent: Function }) => object} create makes the
 *   controller: { run, read, update?, destroy }, and moved?, for when the component is on the page again
 * @returns {{ controller: object, update: (parts: string) => void, release: () => void }} update() with what the
 *   component shows, of which only a change reaches the controller; release() when the component leaves
 */
export function keepController(kind, place, create) {
    const { kept } = library();
    const key = `${kind}|${place.props().id}`;
    let entry = kept.get(key);
    if (entry) {
        clearTimeout(entry.leaving);
        entry.place = place;
        if (entry.content) place.showContent(entry.content);
        entry.controller.moved?.();
    } else {
        entry = { place, content: null, parts: null, leaving: 0 };
        kept.set(key, entry);
        const own = entry;
        own.controller = create({
            props: () => own.place.props(),
            element: () => own.place.element,
            showContent(content) {
                own.content = content;
                own.place.showContent(content);
            }
        });
    }
    const { controller } = entry;
    return {
        controller,
        update(parts) {
            const isNew = entry.parts !== null && entry.parts !== parts;
            entry.parts = parts;
            if (isNew) controller.update?.();
        },
        release() {
            // another component with this id is on the page already
            if (entry.place !== place) return;
            entry.leaving = setTimeout(() => {
                kept.delete(key);
                controller.destroy();
            }, 0);
        }
    };
}
