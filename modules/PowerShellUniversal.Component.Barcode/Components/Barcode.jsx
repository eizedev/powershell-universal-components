import React, { useEffect, useMemo, useRef, useState } from "react";
import ExportMenu from "../../../shared/js/ExportMenu.jsx";
import { createIcon } from "../../../shared/js/Icon.jsx";
import { addressRule, isPicture } from "../../../shared/js/address.js";
import { answerStateRequests } from "../../../shared/js/elementState.js";
import { ICONS } from "../../../shared/js/icons.js";
import { useFrame } from "../../../shared/js/useFrame.js";
import { useLatest } from "../../../shared/js/useLatest.js";
import Picture from "./Picture.jsx";
import { draw } from "./draw.js";
import { barcodeLabels, TYPE_NAMES } from "./labels.js";
import { savePicture } from "./pictureFile.js";

const Icon = createIcon(ICONS, "udbarcode");

/** A long content is no name: its beginning tells the codes of a page apart. */
const NAME_LENGTH = 100;

function nameOf(type, value) {
    const text = String(value ?? "");
    return `${TYPE_NAMES[type] ?? type}: ${text.length > NAME_LENGTH ? `${text.slice(0, NAME_LENGTH)}…` : text}`;
}

/** The drawing, or null when bwip-js refuses the value or an option. The reason goes to the console. */
function useDrawing({ codeType, value, errorCorrection, noText, options }, logo) {
    const settings = JSON.stringify(options ?? {});
    return useMemo(() => {
        try {
            return draw({ type: codeType, value, errorCorrection, noText, logo: Boolean(logo), options: JSON.parse(settings) });
        } catch (error) {
            console.error("New-UDBarcode:", error);
            return null;
        }
    }, [codeType, value, errorCorrection, noText, logo, settings]);
}

/** The logo's address when the component may load it: a picture in the text, the app's server or -AllowedUrl. */
function logoOf(logo, allowedUrl) {
    if (!logo) return null;
    if (isPicture(logo) || addressRule(allowedUrl ?? [], window.location.href)(logo)) return logo;
    console.warn(`New-UDBarcode: the logo's address is not in -AllowedUrl: ${logo}`);
    return null;
}

/** The quiet row under the code: Export and Full screen, as icons. */
function Tools({ frame, labels, formats, noFullscreen, onExport }) {
    if (noFullscreen && formats.length === 0) return null;
    const big = frame.full || frame.enlarged;
    // Safari on an iPhone puts no element on the full screen: there the code fills the browser window
    const toggle = frame.fullOk ? frame.toggleFull : () => frame.setEnlarged(!big);
    const text = big ? labels.exitFullScreen : labels.fullScreen;
    return (
        <div className="udbarcode-tools">
            {formats.length > 0 && <ExportMenu prefix="udbarcode" Icon={Icon} labels={labels} formats={formats} onExport={onExport} />}
            {!noFullscreen && (
                <button type="button" className="udbarcode-button udbarcode-command" aria-label={text} data-tip={text} onClick={toggle}>
                    <Icon name={big ? "exitFullScreen" : "fullScreen"} />
                </button>
            )}
        </div>
    );
}

/** New-UDBarcode. Props are the keys of the hashtable it returns. */
export default function Barcode(props) {
    const { id, codeType, value, onClick, className, style, height, width, noCard, color, backgroundColor, export: formats = [] } = props;
    const root = useRef(null);
    const picture = useRef(null);
    const [problem, setProblem] = useState(null);
    const frame = useFrame(root);
    const labels = barcodeLabels(props.locale, props.labels);
    const logo = logoOf(props.logo, props.allowedUrl);
    const drawing = useDrawing(props, logo);
    // the message that stands in for the code has no button to go back
    const { setEnlarged } = frame;
    useEffect(() => { if (!drawing) setEnlarged(false); }, [drawing, setEnlarged]);
    const label = props.label || nameOf(codeType, value);

    // PSU takes only an answer given in the same call (elementState.js)
    const shown = useLatest({ id, type: codeType, value });
    useEffect(() => answerStateRequests(window.UniversalDashboard, id, () => shown.current), [id, shown]);

    const save = async (format) => {
        setProblem(null);
        try {
            await savePicture(picture.current, format, props.exportFileName);
        } catch (error) {
            console.error("New-UDBarcode:", error);
            setProblem(labels.exportFailed);
        }
    };
    const code = drawing && <Picture ref={picture} drawing={drawing} logo={logo} label={label} hidden={Boolean(onClick)} />;
    const classes = ["udbarcode", noCard && "udbarcode-no-card", (height || width) && "udbarcode-sized", className].filter(Boolean).join(" ");
    // the same tokens a stylesheet sets, for this one code
    const own = { height, width, ...(color && { "--psu-barcode-ink": color }), ...(backgroundColor && { "--psu-barcode-field": backgroundColor }), ...style };
    return (
        <div id={id} ref={root} className={classes} style={own} data-enlarged={frame.enlarged ? "" : undefined}>
            {!drawing && <p className="udbarcode-problem" role="alert">{labels.failed}</p>}
            {onClick && code ? <button type="button" className="udbarcode-code" aria-label={label} onClick={() => onClick({ type: codeType, value })}>{code}</button> : code}
            {drawing && <Tools frame={frame} labels={labels} formats={formats} noFullscreen={props.noFullscreen} onExport={save} />}
            {problem && <p className="udbarcode-problem" role="alert">{problem}</p>}
        </div>
    );
}
