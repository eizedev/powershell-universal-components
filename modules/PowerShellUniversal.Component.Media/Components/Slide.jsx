import React from "react";
import { safeUrl } from "../../../shared/js/address.js";
import Picture from "./Picture";
import { mediaSource } from "./sources.js";

/** A link of a slide: an app path in this page, another server in a new tab. */
function SlideLink({ slide }) {
    const href = safeUrl(slide.href);
    if (!href) return null;
    const outside = /^https?:/i.test(href);
    return <a className="udmd-link" href={href} {...(outside ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{slide.linkText || slide.title || href}</a>;
}

/** One slide of New-UDCarouselSlide: PSU components, or a picture with a title, a text and a link. */
export default function Slide({ slide, props, labels, eager }) {
    const mark = props.onClick && props.showClickHint ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg> : null;
    const caption = slide.title || slide.text || slide.href ? (
        <div className="udmd-caption">
            {slide.title ? <div className="udmd-title">{slide.title}{mark}</div> : null}
            {slide.text ? <div className="udmd-text">{slide.text}{slide.title ? null : mark}</div> : null}
            <SlideLink slide={slide} />
        </div>
    ) : null;
    const alone = mark && !slide.title && !slide.text ? <span className="udmd-mark">{mark}</span> : null;
    return (
        <article className="udmd-slide">
            {slide.image ? (
                <div className="udmd-picture">
                    <Picture className="udmd-image" source={mediaSource(slide.image, props.allowedUrl, document.baseURI)} alt={slide.alt} note={labels.blocked} eager={eager} />
                    {caption}
                    {alone}
                </div>
            ) : caption}
            {slide.content && props.render ? <div className="udmd-content">{props.render(slide.content)}</div> : null}
            {slide.image ? null : alone}
        </article>
    );
}
