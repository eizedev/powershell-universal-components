import React, { useLayoutEffect, useRef } from "react";
import { storeTexts } from "./prepare";

function Notice({ store, locale }) {
    const t = storeTexts(locale);
    const box = useRef(null);
    // a notice that goes while it has the focus gives it to the report, else the browser drops it
    useLayoutEffect(() => {
        const el = box.current;
        return () => {
            if (el.contains(el.getRootNode().activeElement)) el.parentElement?.querySelector(".pk-root")?.focus({ preventScroll: true });
        };
    }, []);
    const loading = store.status === "loading";
    return (
        <div className="ud-pivot-store-notice" role="alert" data-testid="pivot-store-notice" ref={box}>
            <span>{loading ? t.loading : `${t.missing} ${store.reload ? t.reload : t.goOn}`}</span>
            <button type="button" aria-disabled={loading} onClick={loading ? undefined : store.retry}>
                {t.again}
            </button>
            <button type="button" aria-label={t.close} title={t.close} onClick={store.close}>
                {"\u00d7"}
            </button>
        </div>
    );
}

// The line above the report when views of the template store could not be loaded, until the reader closes
// it or another try gets them. The first load shows nothing here: the report is there, only the Views
// menu waits.
export default function StoreNotice({ store, locale }) {
    const shown = !store.closed && (store.status === "failed" || store.again);
    return shown ? <Notice store={store} locale={locale} /> : null;
}
