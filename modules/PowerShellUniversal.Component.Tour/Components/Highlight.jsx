import { createHighlight } from "./highlightController.js";
import { useController } from "./useController";

/** New-UDHighlight: one element of the page, when Show-UDHighlight asks for it. */
export default function Highlight(props) {
    return useController(props, "highlight", createHighlight);
}
