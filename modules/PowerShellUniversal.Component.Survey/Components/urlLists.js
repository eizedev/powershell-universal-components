/*
 * Choices a definition loads from a web address (choicesByUrl). SurveyJS works out the address and reads
 * the answer; the module sends the request, so it can check the address, tell a failed list from an empty
 * one and offer another try. SurveyJS drops the answer of an address that is no longer the current one.
 */
export function createUrlLists(survey, { isAllowed, send, onChange }) {
    /** @type {Map<string, { state: "loading" | "failed" | "blocked", attempt: () => void }>} */
    const requests = new Map();
    const hasUrl = (question) => Boolean(question.choicesByUrl?.url);

    survey.webProvider = {
        canHandleRequest: () => true,
        sendRequest({ url }, answer) {
            const request = { state: "loading", attempt: null };
            requests.set(url, request);
            // without an answer the list stays open for SurveyJS, and the answers of the field are kept
            request.attempt = () => {
                if (!isAllowed(url)) {
                    request.state = "blocked";
                    onChange();
                    return;
                }
                request.state = "loading";
                onChange();
                send(url).then((response) => {
                    requests.delete(url);
                    answer({ status: 200, response });
                }, () => {
                    request.state = "failed";
                }).finally(onChange);
            };
            request.attempt();
        }
    };

    const requestOf = (question) => requests.get(question.choicesByUrl.processedUrl);
    return {
        stateOf(question) {
            if (!hasUrl(question)) return null;
            if (question.choicesByUrl.isWaitingForParameters) return { state: "waiting", count: 0 };
            const request = question.choicesByUrl.isRunning && requestOf(question);
            if (request) return { state: request.state === "blocked" ? "failed" : request.state, address: request.state === "blocked" ? question.choicesByUrl.processedUrl : undefined, count: 0 };
            return { state: "loaded", count: question.choicesFromUrl?.length ?? 0 };
        },
        retry: (question) => hasUrl(question) && requestOf(question)?.attempt(),
        reload() {
            for (const question of survey.getAllQuestions(false, false, true).filter(hasUrl)) {
                // SurveyJS asks an address only once, unless it forgets that it did
                question.choicesByUrl.lastObjHash = "";
                question.runChoicesByUrl();
            }
        }
    };
}

/** Fetches a list; the answer of an address outside the rule, reached by a redirect, is refused. */
export const fetchList = (isAllowed) => async (url) => {
    const response = await fetch(url, { headers: { Accept: "application/json, text/plain, application/xml" } });
    if (!response.ok || !isAllowed(response.url || url)) throw new Error(`${url}: ${response.status}`);
    return response.text();
};
