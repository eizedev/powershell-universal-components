import React, { useState } from "react";
import { safeUrl } from "../../../shared/js/address.js";
import { mediaSource } from "./sources.js";

/** A link of a slide: an app path in this page, another server in a new tab. */
function SlideLink({ slide }) {
    const href = safeUrl(slide.href);
    if (!href) return null;
    const outside = /^https?:/i.test(href);
    return <a className="udmd-link" href={href} {...(outside ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{slide.linkText || slide.title || href}</a>;
}

function Picture({ slide, source, labels, eager }) {
    const [failed, setFailed] = useState(null);
    if (!source || failed === source) return <div className="udmd-missing">{slide.alt || labels.blocked}</div>;
    return <img className="udmd-image" src={source} alt={slide.alt || ""} loading={eager ? "eager" : "lazy"} decoding="async" draggable="false" onError={() => setFailed(source)} />;
}

/** One slide of New-UDCarouselSlide: PSU components, or a picture with a title, a text and a link. */
export default function Slide({ slide, props, labels, eager }) {
    const caption = slide.title || slide.text || slide.href;
    return (
        <article className={`udmd-slide${slide.image ? " udmd-with-image" : ""}`}>
            {slide.image ? <Picture slide={slide} source={mediaSource(slide.image, props.allowedUrl, document.baseURI)} labels={labels} eager={eager} /> : null}
            {caption ? (
                <div className="udmd-caption">
                    {slide.title ? <div className="udmd-title">{slide.title}</div> : null}
                    {slide.text ? <div className="udmd-text">{slide.text}</div> : null}
                    <SlideLink slide={slide} />
                </div>
            ) : null}
            {slide.content && props.render ? <div className="udmd-content">{props.render(slide.content)}</div> : null}
        </article>
    );
}
