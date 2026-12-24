import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import "./player.js";
import { answerStateRequests } from "../../../shared/js/elementState.js";
import { createHandOver } from "../../../shared/js/handOver.js";
import { useLatest } from "../../../shared/js/useLatest.js";
import Frame from "./Frame";
import { labelsOf, localeOf } from "./labels.js";
import { mediaSource } from "./sources.js";
import { useReducedMotion } from "./useReducedMotion.js";

// PSU remounts the component on a light/dark switch and when a modal opens: the film goes on where it was
const handOver = createHandOver();

const listOf = (value) => (Array.isArray(value) ? value : value ? [value] : []);

/** The video element, what the app gets of it, and the place it goes on from after a remount. */
function useVideo(props) {
    const element = useRef(null);
    const latest = useLatest(props);
    // the player empties the element before React removes it, so its place is noted while it plays
    const at = useRef({ time: 0, playing: false });
    // before the refs of what replaces this component are set, which take the place over
    useLayoutEffect(() => {
        const keep = () => handOver.give(props.id, { ...at.current, source: latest.current.source });
        return keep;
    }, [props.id, latest]);
    // a function and not an effect: PSU's Paper may draw the element later than the component around it
    const attach = useCallback((video) => {
        element.current = video;
        const before = video && handOver.take(props.id);
        if (!before || before.source !== latest.current.source) return;
        video.currentTime = before.time;
        if (before.playing) video.play().catch(() => {});
    }, [props.id, latest]);
    useEffect(() => answerStateRequests(window.UniversalDashboard, props.id, () => {
        const duration = element.current?.duration;
        return { id: props.id, time: Math.round(at.current.time), duration: Number.isFinite(duration) ? Math.round(duration) : null, playing: at.current.playing };
    }), [props.id]);
    const note = (event, playing, name) => {
        // an element without its film: the player is being taken down
        if (!event.target.isConnected || !event.target.readyState) return;
        at.current = { time: event.target.currentTime, playing };
        if (name) latest.current[name]?.({ id: props.id, time: Math.round(event.target.currentTime) });
    };
    return {
        ref: attach,
        onPlay: (event) => note(event, true, "onPlay"),
        onPause: (event) => { if (!event.target.ended) note(event, false, "onPause"); },
        onEnded: (event) => note(event, false, "onEnd"),
        onTimeUpdate: (event) => { if (event.target.readyState) at.current.time = event.target.currentTime; }
    };
}

/** New-UDVideo: a video file in the Video.js player. */
export default function Video(props) {
    const labels = labelsOf(props.locale, props.labels);
    const reduced = useReducedMotion();
    const video = useVideo(props);
    const [failed, setFailed] = useState(null);
    const address = (value) => mediaSource(value, props.allowedUrl, document.baseURI) || undefined;
    const source = address(props.source);
    if (!source || failed === source) return <Frame props={props} kind="video" flush><div className="udmd-missing" role="status">{labels.videoFailed}</div></Frame>;
    const autoPlay = Boolean(props.autoPlay) && !reduced;
    return (
        <Frame props={props} kind="video" flush>
            <media-i18n lang={localeOf(props.locale)}>
                <video-player poster={address(props.poster)}>
                    <video-skin class="udmd-player" style={props.height ? { height: props.height, aspectRatio: "auto" } : undefined}>
                        <video
                            src={source} {...video} playsInline preload="metadata" aria-label={props.label || undefined}
                            // browsers start a film by themselves only without sound
                            autoPlay={autoPlay} muted={autoPlay || Boolean(props.muted)} loop={Boolean(props.loop)}
                            onError={() => setFailed(source)}
                        >
                            {listOf(props.captions).filter((track) => address(track.source)).map((track, i) => (
                                <track key={track.source} kind="captions" src={address(track.source)} srcLang={track.language} label={track.label || track.language} default={i === 0 && Boolean(props.showCaptions)} />
                            ))}
                        </video>
                    </video-skin>
                </video-player>
            </media-i18n>
            {props.title || props.text ? <div className="udmd-caption">{props.title ? <div className="udmd-title">{props.title}</div> : null}{props.text ? <div className="udmd-text">{props.text}</div> : null}</div> : null}
        </Frame>
    );
}
