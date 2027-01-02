import { useSyncExternalStore } from "react";

/** A window with less room shows the details below the row in place of beside the list. */
const WIDE = "(min-width: 720px)";

const subscribe = (notify) => {
    const media = window.matchMedia(WIDE);
    media.addEventListener("change", notify);
    return () => media.removeEventListener("change", notify);
};

/** Whether the browser window has room for the details beside the list. */
export const useWide = () => useSyncExternalStore(subscribe, () => window.matchMedia(WIDE).matches);
