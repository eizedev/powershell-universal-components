import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ReactElementFactory, Survey as SurveyView } from "survey-react-ui";
import { answerStateRequests } from "../../../shared/js/elementState.js";
import { numericFontSize } from "../../../shared/js/fontSize.js";
import { createHandOver } from "../../../shared/js/handOver.js";
import { usePsuTheme } from "../../../shared/js/psuTheme.js";
import { useLatest } from "../../../shared/js/useLatest.js";
import { answerCommands } from "./commands.js";
import { statusId } from "./elementIds.js";
import { createFocus } from "./focus.js";
import { createForm } from "./form.js";
import { FormContext } from "./formContext.js";
import { fill } from "./labels.js";
import QuestionStatus from "./QuestionStatus";
import { currentStep, visibleSteps } from "./snapshot.js";
import { surveyTheme } from "./theme.js";

ReactElementFactory.Instance.registerElement("udsv-question", (props) => React.createElement(QuestionStatus, props));

/*
 * PSU remounts the component on a light/dark switch and when a modal opens (shared/js/handOver.js): the
 * new one takes over answers, messages, step, review, loaded lists, an -OnValidateStep or -OnFinish that still runs
 * and the finished state.
 */
const handOver = createHandOver();

/** "Step 2 of 4: Storage", or nothing in a form of one step. */
function stepText(form) {
    const steps = visibleSteps(form.survey);
    const step = currentStep(form.survey);
    if (steps.length < 2 || !step) return "";
    return fill(form.labels.step, { number: steps.indexOf(step) + 1, count: steps.length, name: step.locNavigationTitle?.renderedHtml || step.title || step.name });
}

/** Tells of each change of step, and moves the focus to the form: a keyboard and a screen reader go on there. */
function useStepChange(form, focus, change) {
    useEffect(() => {
        if (!form) return undefined;
        const moved = () => {
            // SurveyJS tells of the review before it opens it
            queueMicrotask(() => change({ step: stepText(form), review: form.survey.isShowingPreview }));
            // a field with an error takes the focus itself (fieldErrors.js)
            focus.step();
        };
        form.survey.onCurrentPageChanged.add(moved);
        form.survey.onShowingPreview.add(moved);
        return () => {
            form.survey.onCurrentPageChanged.remove(moved);
            form.survey.onShowingPreview.remove(moved);
        };
    }, [form, focus, change]);
}

/** The places the form moves the focus to (focus.js says when). */
function useFocus(root, message) {
    return useMemo(() => {
        const focus = createFocus();
        return {
            step: () => focus.step(() => root.current?.focus({ preventScroll: true })),
            question: (question) => focus.target(() => question.focus(true)),
            status: (question) => focus.target(() => document.getElementById(statusId(question))?.querySelector("button")?.focus()),
            message: () => focus.target(() => message.current?.focus())
        };
    }, [root, message]);
}

/** What makes a new form: with any other change of the props the form of the reader stays. */
const formKey = (props) => JSON.stringify([props.id, props.definition, props.lists, props.locale, props.labels, props.allowedUrl, props.finishText, props.review, props.clearDependent]);

// busy: which way on is being checked (next, review, finish, jump); finishing: -OnFinish runs;
// finished: null while the form is open, { components } once -OnFinish is through
const NO_FORM = { form: null, message: null, busy: null, finishing: false, finished: null, step: "", review: false, fontSize: undefined };

/**
 * The form of this component and what to show around it. The form is made in a layout effect and not
 * while rendering: only then has the component before a remount left its answers (handOver.js).
 * @returns {[object, (part: object) => void]} the view, and the function that changes parts of it
 */
function useForm(props, mode, root, focus) {
    const latest = useLatest(props);
    const [view, setView] = useState(NO_FORM);
    const change = useCallback((part) => setView((before) => ({ ...before, ...part })), []);
    const finished = useRef(null);
    const message = useRef(null);
    const key = formKey(props);
    useLayoutEffect(() => {
        const { id, definition } = latest.current;
        const before = handOver.take(id);
        const kept = before?.definition === definition ? before : null;
        const fontSize = numericFontSize(root.current, "--psu-survey-font-size");
        const form = createForm(latest.current, {
            kept: kept?.form ?? null,
            mode,
            fontSize,
            endpoint: (name) => latest.current[name],
            ui: {
                focus,
                say(text) {
                    message.current = text;
                    change({ message: text });
                },
                busy: (busy) => change({ busy }),
                finishing: (finishing) => change({ finishing }),
                finished(components) {
                    finished.current = { components };
                    change({ finished: finished.current });
                },
                lists: () => change({})
            }
        });
        finished.current = kept?.finished ?? null;
        message.current = kept?.message ?? null;
        // the form exists only from here on, and has to be drawn before the browser paints
        setView({ ...NO_FORM, form, message: message.current, finished: finished.current, review: form.survey.isShowingPreview, fontSize });
        form.resume();
        return () => {
            handOver.give(id, { definition, form: form.keep(document.activeElement), finished: finished.current, message: message.current });
            form.dispose();
        };
        // the mode of a form that stays is set below
    }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
    const { form, fontSize } = view;
    useEffect(() => form?.survey.applyTheme(surveyTheme(mode, fontSize)), [form, mode, fontSize]);
    return [view, change];
}

/** New-UDSurvey: a SurveyJS form in the app's look whose lists and events run in PowerShell. */
export default function Survey(props) {
    const root = useRef(null);
    const messageBox = useRef(null);
    const focus = useFocus(root, messageBox);
    const [view, change] = useForm(props, usePsuTheme().mode, root, focus);
    const { form, finished, fontSize } = view;
    useStepChange(form, focus, change);
    useEffect(() => form ? answerStateRequests(window.UniversalDashboard, props.id, form.state) : undefined, [props.id, form]);
    useEffect(() => form ? answerCommands(window.UniversalDashboard, props.id, form.run) : undefined, [props.id, form]);
    const wasOpen = useRef(false);
    useEffect(() => {
        // what stands in the form's place gets the focus, unless the form was finished before a remount
        if (finished && wasOpen.current) root.current?.focus({ preventScroll: true });
        wasOpen.current = Boolean(form) && !finished;
    }, [form, finished]);

    const busy = view.finishing ? "finish" : view.busy;
    const message = [...(form?.general ?? []), view.message].filter(Boolean).join(" ");
    const className = ["udsv", view.review && "udsv-review", props.className].filter(Boolean).join(" ");
    return (
        <div id={props.id} className={className} style={{ ...(fontSize && { "--udsv-font-size": fontSize }), ...props.style }} tabIndex={-1} ref={root} role="group" aria-label={view.step || undefined} data-busy={busy ?? undefined}>
            <div className="udsv-sr" role="status">{busy ? form.labels.loading : ""}</div>
            <div className={message ? "udsv-message" : "udsv-sr"} role="alert" tabIndex={-1} ref={messageBox}>{message}</div>
            {form && (finished
                ? <Finished components={finished.components} text={form.labels.finished} render={props.render} />
                // a new object with every render, so the fields read the state of their lists again
                : <FormContext.Provider value={{ ...form }}><FormView form={form} inert={view.finishing} /></FormContext.Provider>)}
        </div>
    );
}

/** The form; while -OnFinish runs nothing in it can be changed. */
function FormView({ form, inert }) {
    const view = useMemo(() => <SurveyView model={form.survey} />, [form]);
    return <div className="udsv-form" inert={inert ? "" : undefined} aria-busy={inert}>{view}</div>;
}

/** What stands in the form's place once it is sent. */
function Finished({ components, text, render }) {
    return components ? render(components) : <div className="udsv-finished" role="status">{text}</div>;
}
