import React, { useLayoutEffect, useState } from "react";
import { NO_LIVE_DATA, nextLiveData, handOverLiveData, takeLiveData } from "./liveData.js";
import { useLatest } from "../../../shared/js/useLatest";

/*
 * The chart with the rows of Set-UDEChartData -Append merged into its data (liveData.js). The props
 * reach the chart otherwise unchanged, so a chart that is never appended to gets its data as before.
 */
export function withLiveData(Chart) {
    return function LiveData({ append, ...props }) {
        // the data this chart was mounted with, for PSU's remount
        const [mountData] = useState(props.data);
        const [live, setLive] = useState(NO_LIVE_DATA);
        // new props: the next state during render, as React's docs do for state derived from props
        const next = nextLiveData(live, props.data, append);
        if (next !== live) {
            setLive(next);
        }
        const latest = useLatest(next);
        // a layout effect: PSU swaps the old chart for the new one in one commit, after the new one
        // rendered, and React runs the old one's layout cleanup before the new one's layout effect
        useLayoutEffect(() => {
            const handed = takeLiveData(props.id, mountData);
            // rows from the chart this one replaces: drawn before the browser paints, so no flash
            if (handed) setLive(handed);
            // the rows shown when the chart goes, not when it came: read at cleanup on purpose
            // eslint-disable-next-line react-hooks/exhaustive-deps
            return () => handOverLiveData(props.id, mountData, latest.current);
        }, [props.id, mountData, latest]);
        return <Chart {...props} data={next.rows} />;
    };
}
