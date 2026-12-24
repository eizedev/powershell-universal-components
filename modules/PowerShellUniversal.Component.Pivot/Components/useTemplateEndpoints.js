import { useCallback, useMemo, useState } from "react";
import { callEndpoint, mergeTemplates, readTemplates, templateKey } from "./prepare";
import { useStoreViews } from "./useStoreViews";

/*
 * The Views menu's templates (-Templates and a template store) and the endpoints that save, delete and
 * publish them (-OnSaveTemplate, -OnDeleteTemplate, -OnPublishTemplate).
 * latestRef: a ref to the current props; fileShown: whether a reader's file is shown.
 */
export function useTemplateEndpoints(props, latestRef, fileShown) {
    // ---- templates -------------------------------------------------------------------------------
    const templatesKey = JSON.stringify(props.templates ?? null);
    const serverTemplates = useMemo(() => readTemplates(JSON.parse(templatesKey)), [templatesKey]);
    const [saved, setSaved] = useState([]);
    const [deleted, setDeleted] = useState(() => new Set());
    const store = useStoreViews(props, latestRef);
    // new views from the store, or from an app that keeps them itself, include what was saved and leave
    // out what was deleted: reset during the render that brings them
    // (react.dev/learn/you-might-not-need-an-effect), not in an effect after it
    const kept = store.onServer ? store.views : templatesKey;
    const [keptFor, setKeptFor] = useState(kept);
    if (keptFor !== kept) {
        setKeptFor(kept);
        setSaved([]);
        setDeleted(new Set());
    }
    // a shared view of the store takes the place of a shipped one of its name (an admin saved over it),
    // which is back when the store's is deleted
    const templates = useMemo(
        () => (store.onServer ? mergeTemplates(serverTemplates, mergeTemplates(store.views, saved, deleted), new Set()) : mergeTemplates(serverTemplates, saved, deleted)),
        [store.onServer, serverTemplates, store.views, saved, deleted]
    );
    // while a file is shown, "My views" are the browser's views of that file: the reader's own views of
    // the app's data on the server stay out (they cannot be saved over or deleted from here)
    const shownTemplates = useMemo(() => (fileShown ? templates.filter((t) => t.scope !== "user") : templates), [fileShown, templates]);

    // a template the server confirmed: shown until the server sends the templates again
    const keep = useCallback((template) => {
        const key = templateKey(template.scope, template.name);
        setSaved((list) => [...list.filter((t) => templateKey(t.scope, t.name) !== key), template]);
        setDeleted((set) => {
            if (!set.has(key)) return set;
            const next = new Set(set);
            next.delete(key);
            return next;
        });
    }, []);
    // a file's views are kept by the browser's store (pivotkit keeps them per file), not by the server
    // Without the store's list nothing is saved either: a view of the same name would be replaced unasked
    const serverSaves = !fileShown && store.status === "ready";
    const onSaveTemplate = serverSaves && typeof props.onSaveTemplate === "function"
        ? async (name, current) => {
              await callEndpoint(latestRef.current.onSaveTemplate, { name, view: current, json: JSON.stringify(current), scope: "user" });
              keep({ name, view: current, scope: "user", deletable: true });
          }
        : undefined;
    const onDeleteTemplate = serverSaves && typeof props.onDeleteTemplate === "function"
        ? async (name, how) => {
              const scope = how && how.scope === "shared" ? "shared" : "user";
              await callEndpoint(latestRef.current.onDeleteTemplate, { name, scope });
              setDeleted((set) => new Set(set).add(templateKey(scope, name)));
          }
        : undefined;
    // -AdminRole: the server sends canPublish only to readers with one of its roles, and checks again
    const onPublishTemplate = serverSaves && props.canPublish === true && typeof props.onPublishTemplate === "function"
        ? async (name, current) => {
              await callEndpoint(latestRef.current.onPublishTemplate, { name, view: current, json: JSON.stringify(current), scope: "shared" });
              keep({ name, view: current, scope: "shared", deletable: true });
          }
        : undefined;
    return { shownTemplates, store, onSaveTemplate, onDeleteTemplate, onPublishTemplate };
}
