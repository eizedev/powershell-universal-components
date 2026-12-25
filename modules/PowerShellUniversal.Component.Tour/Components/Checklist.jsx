import { createChecklist } from "./checklistController.js";
import { useController } from "./useController";

/** New-UDChecklist: first steps in a corner of the page that tick themselves off. */
export default function Checklist(props) {
    return useController(props, "checklist", createChecklist);
}
