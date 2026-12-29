import React, { forwardRef } from "react";

/** The code as inline SVG: its field, its shapes and the logo. `hidden`: a button around it has the name. */
const Picture = forwardRef(function Picture({ drawing, logo, label, hidden }, ref) {
    const { box: [x, y, width, height], modules, matrix, text, paths, logo: place } = drawing;
    const name = hidden ? { "aria-hidden": true } : { role: "img", "aria-label": label };
    return (
        <svg ref={ref} className={`udbarcode-picture ${matrix ? "udbarcode-squares" : "udbarcode-bars"}`} style={{ "--udbarcode-modules": modules }} viewBox={`${x} ${y} ${width} ${height}`} focusable="false" {...name}>
            <rect className="udbarcode-field" x={x} y={y} width={width} height={height} />
            <g shapeRendering="crispEdges">{paths.filter((path) => path.stroke || !text).map((path, index) => <path key={index} {...path} />)}</g>
            {/* the text's letters, smooth */}
            <g>{paths.filter((path) => !path.stroke && text).map((path, index) => <path key={index} {...path} />)}</g>
            {place && <rect className="udbarcode-field" x={place.x} y={place.y} width={place.side} height={place.side} />}
            {place && <image href={logo} x={place.x + place.margin} y={place.y + place.margin} width={place.side - 2 * place.margin} height={place.side - 2 * place.margin} preserveAspectRatio="xMidYMid meet" />}
        </svg>
    );
});

export default Picture;
