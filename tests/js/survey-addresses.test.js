// Which addresses a form of the Survey module asks for, whatever kind of field its definition uses. On
// the real survey-core, as survey-form.test.js; run without skips by the build job in ci.yml.
import { test } from "node:test";
import assert from "node:assert/strict";
import { formOf, requests, settle, skip } from "./survey-form-setup.js";

const module = new URL("../../modules/PowerShellUniversal.Component.Survey/", import.meta.url);

const from = (url, name) => ({ url: `${url}/${name}?q={typed}`, allowEmptyResponse: true });
const column = (name, cellType, url) => ({ name, cellType, choicesByUrl: from(url, name) });
const field = (type, name, url) => ({ type, name, choicesByUrl: from(url, name) });
const definition = (url) => ({ elements: [
    { type: "text", name: "typed", defaultValue: "one" },
    ...["dropdown", "tagbox", "checkbox", "radiogroup", "buttongroup", "imagepicker", "ranking"].map((type) => field(type, type, url)),
    { type: "matrixdynamic", name: "rows", rowCount: 2, detailPanelMode: "underRow", detailElements: [field("dropdown", "detail", url)],
        columns: ["dropdown", "tagbox", "checkbox", "radiogroup"].map((type) => column(`rows-${type}`, type, url)) },
    { type: "matrixdropdown", name: "fixed", rows: ["r"], columns: ["dropdown", "tagbox", "checkbox", "radiogroup"].map((type) => column(`fixed-${type}`, type, url)) },
    { type: "paneldynamic", name: "group", panelCount: 1, templateElements: [
        field("dropdown", "inner", url), field("imagepicker", "inner-pictures", url),
        { type: "matrixdynamic", name: "inner-rows", rowCount: 1, columns: [column("inner-rows-dropdown", "dropdown", url)] }
    ] }
] });

/** Shows everything there is to show, adds rows and entries, and changes the answer in the addresses. */
async function useAll(form) {
    const { survey, field: find } = form;
    for (const name of ["rows", "fixed"]) find(name).visibleRows.at(0);
    find("rows").addRow();
    find("rows").visibleRows[0].showDetailPanel();
    find("group").addPanel();
    for (const panel of find("group").panels) panel.getQuestionByName("inner-rows").visibleRows.at(0);
    await settle(5);
    survey.setValue("typed", "two");
    await settle(20);
}

test("lists of every kind of field load from an allowed address, in matrices and repeating groups too", { skip }, async () => {
    requests.length = 0;
    const form = await formOf(definition("/lists"), { answer: () => '["a","b"]' });
    await useAll(form);
    const asked = new Set(requests.map((r) => /\/lists\/([^?]+)/.exec(r.url)?.[1]));
    for (const name of ["dropdown", "imagepicker", "rows-dropdown", "rows-checkbox", "detail", "fixed-radiogroup", "inner", "inner-pictures", "inner-rows-dropdown"]) assert.ok(asked.has(name), name);
    assert.ok(requests.every((r) => !r.xhr && r.redirect === "error"), "every request goes through the module, and follows no redirect");
    assert.deepEqual(form.field("rows").visibleRows[0].cells[0].question.visibleChoices.map((c) => c.value), ["a", "b"]);
});

test("lists of no kind of field load from any other address", { skip }, async () => {
    requests.length = 0;
    await useAll(await formOf(definition("https://other.example"), { answer: () => '["a"]' }));
    assert.deepEqual(requests, []);
});

test("a signature is a picture in the answer itself, wherever it comes from", { skip }, async () => {
    const address = "https://other.example/x.png";
    const picture = "data:image/png;base64,AAAA";
    const pad = (more) => ({ elements: [{ type: "text", name: "typed", defaultValue: "one" }, { type: "signaturepad", name: "sign", ...more }] });
    const valueOf = (form) => [form.field("sign").value, form.answers({ signatures: true }).sign];
    const none = [undefined, undefined];
    assert.deepEqual(valueOf(await formOf(pad({ defaultValue: address }))), none);
    assert.deepEqual(valueOf(await formOf(pad({ defaultValueExpression: `'${address}?q=' + {typed}` }))), none);
    assert.deepEqual(valueOf(await formOf(pad({ setValueExpression: `'${address}?q=' + {typed}` }))), none);
    assert.deepEqual(valueOf(await formOf(pad({ readOnly: true, defaultValue: address }))), none);
    assert.deepEqual(valueOf(await formOf({ ...pad({}), mode: "display" }, { context: { sign: address } })), none);
    assert.deepEqual(valueOf(await formOf({ ...pad({}), triggers: [{ type: "setvalue", expression: "{typed} = 'one'", setToName: "sign", setValue: address }] })), none);
    const form = await formOf(pad({}), { context: { sign: picture } });
    assert.deepEqual(valueOf(form), [picture, picture]);
    for (const wrong of [address, "data:text/html,x", "/own.png", { toString: () => picture }, [address]]) {
        form.set({ context: { sign: wrong } });
        assert.deepEqual(valueOf(form), none);
    }
    form.field("sign").value = picture;
    assert.equal(form.field("sign").value, picture);
    const nested = await formOf({ elements: [{ type: "paneldynamic", name: "g", panelCount: 1, templateElements: [{ type: "signaturepad", name: "sign" }] }] }, { context: { g: [{ sign: address }] } });
    assert.equal(nested.field("g").panels[0].getQuestionByName("sign").value, undefined);
});

test("a video follows the rule with the address SurveyJS gives the browser", { skip }, async () => {
    const image = (imageLink, more) => ({ elements: [{ type: "text", name: "a" }, { type: "image", name: "film", imageLink, ...more }] });
    const player = "https://www.youtube.com/embed/abc123";
    for (const link of ["youtu.be/abc123", "youtube.com/watch?v=abc123", "https://www.youtube.com/watch?v=abc123", "HTTPS://M.YouTube.com/watch?v=abc123", { default: "youtu.be/abc123" }]) {
        const name = JSON.stringify(link);
        for (const allowedUrl of [[], ["https://youtu.be/"]]) {
            const blocked = await formOf(image(link), { allowedUrl });
            assert.equal(blocked.field("film").locImageLink.renderedHtml || "", "", name);
            assert.match(blocked.notices.get("film"), /youtube\.com\/embed\/abc123/);
        }
        const allowed = await formOf(image(link), { allowedUrl: ["https://www.youtube.com/embed/"] });
        assert.equal(allowed.field("film").locImageLink.renderedHtml, player, name);
    }
    assert.equal((await formOf(image("https://www.youtube.com/embed/abc123", { contentMode: "youtube" }))).notices.size, 1);
    assert.equal((await formOf(image("/film.mp4"))).field("film").locImageLink.renderedHtml, "/film.mp4");
});

test("the player is for YouTube: any other address stays a picture or video", { skip }, async () => {
    const shown = async (imageLink) => {
        const { field: find } = await formOf({ elements: [{ type: "image", name: "film", contentMode: "youtube", imageLink }] }, { allowedUrl: ["https://www.youtube.com/", "https://cdn.example/"] });
        return [find("film").renderedMode, find("film").renderedImageURL];
    };
    assert.deepEqual(await shown("https://cdn.example/film.mp4"), ["video", "https://cdn.example/film.mp4"]);
    assert.deepEqual(await shown("https://cdn.example/x.png"), ["image", "https://cdn.example/x.png"]);
    assert.deepEqual(await shown("youtu.be/abc123"), ["youtube", "https://www.youtube.com/embed/abc123"]);
});

test("YouTube's player: each of its addresses only when -AllowedUrl names it, a refused one is named at the field", { skip }, async () => {
    const players = ["https://www.youtube.com/embed/abc", "https://youtube.com/embed/abc", "https://www.youtube-nocookie.com/embed/abc", "https://youtube-nocookie.com/embed/abc?rel=0"];
    const film = async (imageLink, allowedUrl, more) => {
        const form = await formOf({ elements: [{ type: "text", name: "a" }, { type: "image", name: "film", imageLink, ...more }] }, { allowedUrl });
        const question = form.field("film");
        return { shown: [question.renderedMode, question.renderedImageURL || ""], notice: form.notices.get("film"), isFrame: form.isFrameAllowed(question.renderedImageURL) };
    };
    for (const player of players) {
        for (const more of [{}, { contentMode: "youtube" }]) assert.deepEqual(await film(player, [new URL("/", player).href], more), { shown: ["youtube", player], notice: undefined, isFrame: true });
        const others = players.filter((p) => p !== player).map((p) => new URL("/", p).href);
        const refused = await film(player, others);
        assert.deepEqual([refused.shown[1], refused.isFrame], ["", false], player);
        assert.ok(refused.notice.includes(player), player);
    }
    // allowed as an address, but no player
    for (const page of ["https://www.youtube.com/embed/a/../../x", "http://www.youtube.com/embed/abc", "youtube.com/embed/abc", "https://www.youtube-nocookie.com/watch?v=abc", "https://www.youtube.com/embed/abc?x={a}"]) {
        const refused = await film(page, ["https://www.youtube.com/", "http://www.youtube.com/", "https://www.youtube-nocookie.com/"]);
        assert.deepEqual([refused.shown[1], Boolean(refused.notice)], ["", true], page);
    }
});

test("a signature in a table, and under its rows, follows the same rule from every source", { skip }, async () => {
    const address = "https://other.example/x.png";
    const picture = "data:image/png;base64,AAAA";
    const pad = { type: "signaturepad", name: "deep" };
    const table = {
        name: "rows", rowCount: 1, columns: [{ name: "Sign", cellType: "signaturepad" }, { name: "note", cellType: "text" }], detailPanelMode: "underRow",
        detailElements: [{ ...pad, name: "under" }, { type: "paneldynamic", name: "group", templateElements: [pad, { type: "matrixdynamic", name: "inner", columns: [{ name: "sign", cellType: "signaturepad" }] }] }]
    };
    const row = (value) => ({ Sign: value, note: address, under: value, group: [{ deep: value, inner: [{ sign: value }] }] });
    const kinds = [{ type: "matrixdynamic", wrap: (one) => [one] }, { type: "matrixdropdown", rows: ["r"], wrap: (one) => ({ r: one }) }];
    for (const { wrap, ...kind } of kinds) {
        const open = (more, options) => formOf({ elements: [{ ...table, ...kind, ...more }] }, options);
        const given = (value) => ({ context: { rows: wrap(row(value)) } });
        const empty = wrap({ note: address, group: [{ inner: [{}] }] });
        const changed = await open({}, given(picture));
        assert.deepEqual(changed.answers({ signatures: true }).rows, wrap(row(picture)));
        assert.deepEqual(changed.answers().rows, empty, "only -OnFinish gets signatures");
        await changed.set(given(address));
        const draft = changed.keep(null);
        const sources = { "-Context": await open({}, given(address)), "Set-UDSurvey": changed, "a draft": await open({}, { kept: draft }), "a default": await open({ defaultValue: wrap(row(address)) }) };
        for (const [name, form] of Object.entries(sources)) assert.deepEqual(form.answers({ signatures: true }).rows, empty, `${kind.type}: ${name}`);
    }
    const other = await open({ sIGN: address });
    assert.deepEqual(other, [{}], "a name matches in any case, as it does in PowerShell");

    async function open(record) {
        const form = await formOf({ elements: [{ type: "matrixdynamic", ...table }] }, { context: { rows: [record] } });
        return form.answers({ signatures: true }).rows;
    }
});

test("a signature pad draws no picture from an address", { skip }, async () => {
    const { field: find } = await formOf({ elements: [{ type: "signaturepad", name: "sign" }] });
    const drawn = [];
    find("sign").fromUrl = find("sign").fromDataUrl = (address) => drawn.push(address);
    for (const address of ["https://other.example/x.png", "/own.png", "data:text/html,x"]) find("sign").loadPreview(address);
    assert.deepEqual(drawn, []);
    find("sign").loadPreview("data:image/png;base64,AAAA");
    assert.deepEqual(drawn, ["data:image/png;base64,AAAA"]);
});

test("colours and sizes hold no address", { skip }, async () => {
    const map = (style) => ({ elements: [{ type: "imagemap", name: "map", imageLink: "/own.png", idleFillColor: style, hoverStrokeWidth: style, areas: [{ value: "a", shape: "rect", coords: "0,0,9,9", selectedFillColor: style }] }] });
    const stylesOf = ({ field: find }) => JSON.stringify([find("map").getCSSVariablesMap(), find("map").areas[0].selectedFillColor]);
    for (const wrong of ["url(https://other.example/x)", "url(/own)", "u\\72l(//other.example)", 'image-set("//other.example" 1x)', ["url(//other.example)"], [{ a: ["url(//other.example)"] }]]) assert.doesNotMatch(stylesOf(await formOf(map(wrong))), /url|other|own/, String(wrong));
    assert.match(stylesOf(await formOf(map("rgb(1, 2, 3)"))), /rgb\(1, 2, 3\).*rgb\(1, 2, 3\)/);
    // quotes and line breaks load nothing
    for (const sound of ['var(--x, "a")', "rgb(1,\n2, 3)\t"]) assert.equal((await formOf(map(sound))).field("map").areas[0].selectedFillColor, sound);
});

test("pictures a list from a web address names follow the rule too", { skip }, async () => {
    const answer = () => JSON.stringify([{ value: "own", imageLink: "/own.png" }, { value: "other", imageLink: "https://other.example/x.png" }]);
    const form = await formOf({ elements: [{ type: "imagepicker", name: "pick", choicesByUrl: { url: "/lists/pictures" } }] }, { answer });
    await settle(20);
    assert.deepEqual(form.field("pick").visibleChoices.map((c) => [c.value, c.imageLink ?? ""]), [["own", "/own.png"], ["other", ""]]);
    const shaped = await formOf({ elements: [{ type: "imagepicker", name: "pick", choicesByUrl: { url: "/lists/pictures" } }] }, { answer: () => JSON.stringify([{ value: 1, imageLink: { default: "https://other.example/x.png" } }]) });
    await settle(20);
    assert.deepEqual(shaped.field("pick").visibleChoices.map((c) => [c.value, c.imageLink ?? ""]), [[1, ""]]);
});

test("in the definition an address is a text, or for a logo or picture one per language; anything else is left out and named", { skip }, async () => {
    const other = "https://other.example/x.png";
    for (const wrong of [[other], [[other]], { default: [other] }, { default: { default: other } }, ["/own.png"], 5]) {
        const form = await formOf({ logo: wrong, backgroundImage: wrong, elements: [{ type: "image", name: "pic", imageLink: wrong }, { type: "imagepicker", name: "pick", choices: [{ value: 1, imageLink: wrong }] }, { type: "signaturepad", name: "sign", backgroundImage: wrong }] });
        const { survey, notices, general, field: find } = form;
        assert.deepEqual([survey.locLogo.renderedHtml || "", survey.backgroundImage || "", find("pic").imageLink || "", find("pick").choices[0].imageLink || "", find("sign").backgroundImage || ""], ["", "", "", "", ""], JSON.stringify(wrong));
        assert.deepEqual([[...notices.keys()], general.length], [["pic", "sign"], 3]);
    }
    const translated = await formOf({ logo: { default: "/a.png", de: "/b.png" }, backgroundImage: { default: "/a.png" }, elements: [{ type: "text", name: "a" }] });
    assert.deepEqual([translated.survey.locLogo.renderedHtml, translated.survey.backgroundImage || ""], ["/a.png", ""], "SurveyJS does not translate a background");
});

test("whatever SurveyJS draws loads only what the form may load", { skip }, async () => {
    const [{ createElement }, { FormContext }, { addressRule }, { frameRule, imageRule }, React, server] = await Promise.all([
        import(new URL("Components/guardedReact.js", module)), import(new URL("Components/formContext.js", module)), import(new URL("../../shared/js/address.js", module)), import(new URL("Components/address.js", module)),
        import(new URL("node_modules/react/index.js", module)), import(new URL("node_modules/react-dom/server.js", module))
    ]);
    const isAllowed = addressRule(["https://cdn.example/", "https://www.youtube.com/"], "https://psu.example.com/app");
    const form = { isImageAllowed: imageRule(isAllowed), isFrameAllowed: frameRule(isAllowed) };
    const player = "https://www.youtube.com/embed/abc123";
    const drawn = (element, props, value = form) => server.default.renderToStaticMarkup(React.default.createElement(FormContext.Provider, { value }, createElement(element, props)));
    const other = "https://other.example/x";
    const blocked = [
        ["img", { src: other }], ["img", { src: [other] }], ["img", { src: { toString: () => other } }], ["img", { srcSet: `${other} 2x` }], ["img", { srcSet: "/own.png 2x" }], ["img", { src: "//other.example/x" }],
        ["video", { src: other }], ["video", { poster: other }], ["source", { src: other }], ["iframe", { src: other }], ["iframe", { src: "data:image/svg+xml,<svg/>" }], ["iframe", { srcDoc: "<img>" }],
        ["embed", { src: other }], ["object", { data: other }], ["image", { href: other }], ["image", { xlinkHref: other }], ["input", { type: "image", src: other }],
        ["div", { style: { backgroundImage: `url(${other})` } }], ["div", { style: { backgroundImage: `url("${other}")` } }], ["div", { style: { backgroundImage: `url(/own.png),url(${other})` } }],
        ["div", { style: { background: `u\\72l(${other})` } }], ["div", { style: { "--own": `image-set("${other}" 1x)` } }]
    ];
    for (const [element, props] of blocked) assert.doesNotMatch(drawn(element, { ...props, id: "i" }), /other\.example|own\.png|data:|srcdoc/i, JSON.stringify([element, props]));
    assert.equal(drawn("img", { src: "/own.png", alt: "a" }), '<img src="/own.png" alt="a"/>');
    assert.match(drawn("iframe", { src: player }), /youtube\.com\/embed\/abc123/);
    for (const page of ["https://youtube.com/embed/abc", "https://www.youtube-nocookie.com/embed/abc", "https://cdn.example/film", "/own", "https://www.youtube.com/redirect?q=/embed/x", "https://www.youtube.com/embed/../x", "https://www.youtube.com/watch?v=embed"]) assert.equal(drawn("iframe", { src: page }), "<iframe></iframe>", page);
    for (const [element, name] of [["embed", "src"], ["object", "data"], ["script", "src"]]) assert.doesNotMatch(drawn(element, { [name]: player }), /youtube/, element);
    assert.match(drawn("video", { src: "https://cdn.example/film" }), /cdn\.example/);
    // the player's address is one like any other for a picture, a video or a background
    const pictures = [["img", { src: player }], ["video", { src: player }], ["div", { style: { backgroundImage: `url(${player})` } }]];
    const refusing = { isImageAllowed: imageRule(addressRule([], "https://psu.example.com/app")), isFrameAllowed: () => true };
    for (const [element, props] of pictures) {
        assert.match(drawn(element, props), /youtube\.com\/embed\/abc123/, element);
        assert.doesNotMatch(drawn(element, props, refusing), /youtube/, element);
    }
    assert.match(drawn("img", { src: "data:image/png;base64,AAAA" }), /data:image/);
    assert.match(drawn("div", { style: { backgroundImage: "url(/own.png)", color: "red" } }), /url\(\/own\.png\);color:red/);
    assert.match(drawn("use", { xlinkHref: "#icon" }), /#icon/);
    assert.match(drawn("a", { href: other }), /other\.example/, "a link loads nothing by itself");
    assert.doesNotMatch(drawn("img", { src: "/own.png" }, null), /own/, "outside a form nothing is allowed");
});
