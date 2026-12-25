import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import "./player.js";
import { answerStateRequests } from "../../../shared/js/elementState.js";
import { createHandOver } from "../../../shared/js/handOver.js";
import { useLatest } from "../../../shared/js/useLatest.js";
import Frame from "./Frame";
import { labelsOf, localeOf } from "./labels.js";
import { listOf } from "./listOf.js";
import { filmSource, mediaSource } from "./sources.js";
import { watchSubtitles } from "./subtitles.js";
import { useReducedMotion } from "./useReducedMotion.js";

// PSU remounts the component on a light/dark switch and when a modal opens: the film goes on where it was
const handOver = createHandOver();

/** The video element, what the app gets of it, and the place it goes on from after a remount. */
function useVideo(props) {
    const { id, source } = props;
    const element = useRef(null);
    const unwatch = useRef(null);
    const latest = useLatest(props);
    // the player empties the element before React removes it, so its place is noted while it plays; subtitles.js
    // notes the reader's choice of subtitles here
    const at = useRef({ time: 0, playing: false, started: false });
    // going on after a remount is no start: it runs no -OnPlay
    const resuming = useRef(false);
    // before the refs of what replaces this component are set, which take the place over
    useLayoutEffect(() => {
        const keep = () => handOver.give(id, { ...at.current, source: latest.current.source });
        return keep;
    }, [id, latest]);
    // a function and not an effect: PSU's Paper may draw the element later than the component around it
    const attach = useCallback((video) => {
        element.current = video;
        unwatch.current?.();
        unwatch.current = video && watchSubtitles(video, latest, at);
        const before = video && handOver.take(id);
        if (!before) return;
        at.current.subtitles = before.subtitles;
        if (before.source !== source) return;
        at.current = { ...at.current, time: before.time, playing: before.playing, started: before.started };
        if (before.time) video.currentTime = before.time;
        if (!before.started) return;
        // a film the reader stopped stays stopped, also with -AutoPlay
        video.autoplay = false;
        resuming.current = before.playing;
        if (before.playing) video.play().catch(() => { at.current.playing = resuming.current = false; });
    }, [id, source, latest]);
    useEffect(() => answerStateRequests(window.UniversalDashboard, id, () => {
        const duration = element.current?.duration;
        return { id, time: Math.round(at.current.time), duration: Number.isFinite(duration) ? Math.round(duration) : null, playing: at.current.playing };
    }), [id]);
    const note = (event, playing, name) => {
        // an element without its film stops when the player is taken down; a start may come before the film
        if (!event.target.isConnected || (!playing && !event.target.readyState)) return;
        at.current = { ...at.current, time: event.target.currentTime, playing, started: true };
        if (name) latest.current[name]?.({ id, time: Math.round(event.target.currentTime) });
    };
    return {
        ref: attach,
        onPlay: (event) => {
            note(event, true, resuming.current ? undefined : "onPlay");
            resuming.current = false;
        },
        onPause: (event) => { if (!event.target.ended) note(event, false, "onPause"); },
        onEnded: (event) => note(event, false, "onEnd"),
        onTimeUpdate: (event) => { if (event.target.readyState) at.current.time = event.target.currentTime; }
    };
}

const Caption = ({ title, text }) => (title || text ? <div className="udmd-caption">{title ? <div className="udmd-title">{title}</div> : null}{text ? <div className="udmd-text">{text}</div> : null}</div> : null);

/** New-UDVideo: a video file in the Video.js player. */
export default function Video(props) {
    const labels = labelsOf(props.locale, props.labels);
    const reduced = useReducedMotion();
    const video = useVideo(props);
    const [failed, setFailed] = useState(null);
    // a real iPhone, unlike the simulator and a Mac, refuses a film that has subtitles before it is loaded: they follow it
    const [loaded, setLoaded] = useState(null);
    const address = (value) => mediaSource(value, props.allowedUrl, document.baseURI) || undefined;
    const source = filmSource(props.source, props.allowedUrl, document.baseURI) || undefined;
    // forgotten with another film, whose subtitles would else be there before it is loaded
    if (loaded && loaded !== source) setLoaded(null);
    if (!source || failed === source) return <Frame props={props} kind="video" flush><div className="udmd-missing" role="status">{labels.videoFailed}</div><Caption title={props.title} text={props.text} /></Frame>;
    const tracks = listOf(props.captions).map((track) => ({ ...track, source: address(track.source) })).filter((track) => track.source);
    // without it, a browser loads no subtitles from another server; the video then needs that permission too
    const elsewhere = tracks.some((track) => new URL(track.source, document.baseURI).origin !== window.location.origin && !/^data:/i.test(track.source));
    const autoPlay = Boolean(props.autoPlay) && !reduced;
    return (
        <Frame props={props} kind="video" flush>
            <media-i18n lang={localeOf(props.locale)}>
                <video-player poster={address(props.poster)}>
                    <video-skin class={`udmd-player${props.height ? " udmd-fixed" : ""}`} style={props.height ? { height: props.height, maxHeight: "none", aspectRatio: "auto" } : undefined}>
                        <video
                            src={source} {...video} playsInline preload="metadata" aria-label={props.label || undefined}
                            // browsers start a film by themselves only without sound
                            autoPlay={autoPlay} muted={autoPlay || Boolean(props.muted)} loop={Boolean(props.loop)}
                            crossOrigin={elsewhere ? "anonymous" : undefined}
                            onError={() => setFailed(source)}
                            onLoadedMetadata={() => setLoaded(source)}
                        >
                            {loaded && tracks.map((track) => (
                                <track key={track.source} kind="captions" src={track.source} srcLang={track.language} label={track.label || track.language} />
                            ))}
                        </video>
                    </video-skin>
                </video-player>
            </media-i18n>
            <Caption title={props.title} text={props.text} />
        </Frame>
    );
}
