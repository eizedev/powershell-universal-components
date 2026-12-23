// The survey form for the documentation site, loaded only on pages that show one (a lazy chunk of
// charts.js). Its stylesheets go into the page as the event calendar's do: the module's dark values hang
// on <html data-theme>, and the lists SurveyJS opens stand on the page's body, outside a shadow root.
import coreStyles from "survey-core/survey-core.css";
import moduleStyles from "../../../modules/PowerShellUniversal.Component.Survey/Components/survey.css";

export { default } from "../../../modules/PowerShellUniversal.Component.Survey/Components/Survey.jsx";
export const pageStyles = [coreStyles, moduleStyles];

/** What identifies one call of a list script: the answers it depends on, as Get-SurveyListAnswer.ps1 writes them. */
const keyOf = (list, context) => JSON.stringify(list.dependsOn.map((name) => context[name] ?? null));

/**
 * The list scripts of an example. They ran while the site was built, once for every answer they can get;
 * the form gets the list that belongs to the reader's answers.
 * @param {object} props the props New-UDSurvey returned
 * @param {Record<string, Record<string, unknown[]>>} answers prop of a list to its lists by key
 */
export const listScripts = (props, answers) => Object.fromEntries(JSON.parse(props.lists).map((list) => [
    list.prop, async ({ Context }) => answers[list.prop][keyOf(list, Context)]
]));
