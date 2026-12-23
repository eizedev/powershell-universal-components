import DarkTheme from "survey-core/themes/default-dark";

/*
 * SurveyJS's look in the app's colours: its light or dark theme with the variables below set from the
 * module's tokens (survey.css, --udsv-*). SurveyJS writes them on the form and on every list it opens on
 * the page's body.
 */
const CARD_BORDER = "inset 0 0 0 1px var(--udsv-card-border)";
const TOKENS = {
    "--sjs2-color-project-brand-600": "var(--udsv-accent)",
    "--sjs2-color-project-brand-400": "var(--udsv-accent)",
    "--sjs2-color-fg-brand-on-primary": "var(--udsv-on-accent)",
    "--sjs2-color-utility-surface-survey": "transparent",
    "--sjs2-color-utility-body": "var(--udsv-background)",
    "--sjs2-color-utility-sheet": "var(--udsv-background)",
    "--sjs2-color-bg-basic-primary": "var(--udsv-surface)",
    "--sjs2-color-bg-basic-secondary": "var(--udsv-field)",
    "--sjs2-color-fg-basic-primary": "var(--udsv-text)",
    "--sjs2-color-fg-basic-secondary": "var(--udsv-muted)",
    "--sjs2-color-fg-basic-tertiary": "var(--udsv-muted)",
    "--sjs2-color-fg-neutral-primary": "var(--udsv-text)",
    "--sjs2-color-fg-alert-primary": "var(--udsv-error)",
    "--sjs2-color-border-alert-primary": "var(--udsv-error)",
    "--sjs2-color-border-basic-secondary": "var(--udsv-border)",
    "--sjs2-color-component-panel-simple-default-bg": "var(--udsv-card)",
    "--sjs2-color-component-panel-default-bg": "var(--udsv-card)",
    "--sjs2-color-component-panel-dynamic-default-bg": "var(--udsv-card)",
    "--sjs2-border-effect-component-panel-simple-default": CARD_BORDER,
    "--sjs2-border-effect-component-panel-default": CARD_BORDER,
    "--sjs2-border-effect-component-panel-dynamic-default": CARD_BORDER,
    "--sjs2-radius-component-panel": "var(--udsv-radius)",
    "--sjs2-typography-font-family-text": "var(--udsv-font-family)",
    "--sjs2-base-unit-font-size": "calc(var(--udsv-font-size) / 2)",
    "--sjs2-base-unit-line-height": "calc(var(--udsv-font-size) / 2)",
    "--sjs2-base-unit-spacing": "var(--udsv-space-2)"
};

const FORM_GAP = "var(--udsv-space-4)";
// what a control's text leaves of its height; SurveyJS sets text on 1.5 lines
const CONTROL_REST = "(var(--udsv-control-height) - 1.5 * var(--udsv-font-size))";

/** The form fills its place in the app without a margin of its own, and controls have the app's height. */
const LAYOUT = {
    "--sjs2-spacing-large-horizontal": "var(--udsv-card-padding)",
    "--sjs2-spacing-medium-vertical": "var(--udsv-space-3)",
    "--sjs2-layout-component-panel-simple-content-area-padding-horizontal": "var(--udsv-card-padding)",
    "--sjs2-layout-component-panel-simple-content-area-padding-top": "var(--udsv-card-padding)",
    "--sjs2-layout-component-panel-simple-content-area-padding-bottom": "var(--udsv-card-padding)",
    "--sjs2-layout-component-survey-box-gap-vertical": FORM_GAP,
    "--sjs2-layout-component-survey-box-padding-top": "0px",
    "--sjs2-layout-component-survey-box-padding-bottom": "0px",
    "--sjs2-layout-component-survey-header-padding-horizontal": "0px",
    "--sjs2-layout-component-survey-footer-padding-horizontal": "0px",
    "--sjs2-layout-component-page-box-gap-vertical": FORM_GAP,
    "--sjs2-layout-component-page-header-padding-horizontal": "0px",
    "--sjs2-layout-component-page-content-area-padding-horizontal": "0px",
    "--sjs2-layout-component-page-content-area-gap-vertical": FORM_GAP,
    "--sjs2-layout-component-page-content-area-gap-horizontal": FORM_GAP,
    "--sjs2-layout-component-question-box-gap-vertical": "var(--udsv-space-2)",
    "--sjs2-layout-component-labeled-group-box-gap-vertical": "var(--udsv-space-3)",
    "--sjs2-layout-component-action-large-box-padding-vertical": `calc(${CONTROL_REST} / 2)`,
    "--sjs2-layout-component-action-large-box-padding-horizontal": "var(--udsv-space-2)",
    "--sjs2-layout-component-action-medium-box-padding-vertical": `calc(${CONTROL_REST} / 2)`,
    "--sjs2-layout-component-action-small-box-padding-vertical": "var(--udsv-space-1)",
    "--sjs2-layout-component-action-small-box-padding-horizontal": "var(--udsv-space-1)",
    "--sjs2-layout-component-input-medium-content-padding-vertical": `calc(${CONTROL_REST} / 2 - var(--udsv-space-1))`
};

const DARK = (DarkTheme.default ?? DarkTheme).cssVariables;

/**
 * The text size of an app that writes --psu-chart-font-size (or --psu-survey-font-size) as a bare number, as
 * the charts take it: 14 means 14px. CSS cannot use the number, so the form gets the length; undefined for
 * every other value, which survey.css reads itself.
 */
export function numericFontSize(element) {
    const style = getComputedStyle(element);
    const size = style.getPropertyValue("--psu-survey-font-size").trim() || style.getPropertyValue("--psu-chart-font-size").trim();
    return /^\d+(\.\d+)?$/.test(size) ? `${size}px` : undefined;
}

/** The theme for SurveyJS's applyTheme; `fontSize` is numericFontSize's. */
export const surveyTheme = (mode, fontSize) => ({
    themeName: "default",
    colorPalette: mode,
    cssVariables: { ...(mode === "dark" ? DARK : {}), ...TOKENS, ...LAYOUT, ...(fontSize ? { "--udsv-font-size": fontSize } : {}) }
});
