// What happens in the films of the README: one scene per app in examples/. A scene names the address of the app's
// first page, the command the film types first, the element that shows the app is ready, and what the reader does.
// A scene with a demo ends with how to install that demo app.
// The command is shortened for the film: $save or $filterTable stands for a script block the app writes in place.
// Places in numbers are pixels in a window of 1440 by 900: inside a chart there is no element to name.

/** Drags a bar of the Gantt chart to the right by whole days. */
async function delay(reader, bar, days, length) {
    const { width } = await bar.boundingBox();
    const from = await reader.placeOf(bar);
    await reader.drag(from, [{ x: from.x + (width / length) * days, y: from.y }]);
}

/** Chooses an entry of a list in a form: the list opens once PowerShell has answered. */
async function choose(reader, form, label, entry) {
    const option = reader.page.getByRole("option", { name: entry });
    await reader.wait(500);
    await reader.moveTo(form.getByRole("combobox", { name: label }), 250);
    for (let i = 0; i < 8 && !(await option.isVisible()); i++) await reader.clickHere(650);
    await reader.click(option, { wait: 650, before: 350 });
}

export const SCENES = {
    operations: {
        app: "backup-operations",
        path: "night",
        ready: "#night canvas",
        async play(reader, { page, cut }) {
            await reader.wait(4000);
            await reader.click(page.locator("#failed"), { wait: 3600, before: 850 });
            await reader.click(page.locator(".driver-popover-next-btn"), { wait: 3600, before: 700 });
            await reader.move(760, 429, 2000);
            await reader.clickHere();
            await page.locator("#history canvas").waitFor();
            await reader.wait(2200);
            await reader.move(321, 320, 1300);
            await reader.move(1155, 330, 1300);
            await reader.move(611, 302, 900);
            await reader.clickHere(2000);
            await reader.move(1231, 302, 700);
            await reader.clickHere(1300);

            const event = (title) => page.locator(".udec-event", { hasText: title }).first();
            await reader.moveTo(reader.button("Was there maintenance?"), 1000);
            await cut("calendar", event("Backup VM-SQL02"));
            await reader.wait(1300);
            await reader.click(event("Backup VM-SQL02"), { wait: 2300, before: 600 });
            await reader.click(event("Patch window VM-SQL02"), { wait: 3200, before: 600 });

            await reader.moveTo(reader.button("Does this happen often?"), 1000);
            await cut("month", page.locator('[data-testid="pivot-chart"] canvas').first());
            await reader.wait(2000);
            const field = page.locator('.pk-field[data-field="During maintenance"]').first();
            await reader.drag(await reader.placeOf(field, 60), [await reader.placeOf(page.locator('[data-zone="rows"]'))], { wait: 3200 });
            const failed = page.locator('[data-testid="pivot-table"] tr', { hasText: "Yes" }).locator("td.pk-clickable").first();
            await reader.click(failed, { wait: 1800, before: 1200 });
            await reader.click(page.getByTestId("drill-enlarge"), { wait: 3800, before: 600 });
            await reader.click(page.getByTestId("drill-panel").getByRole("button", { name: "Close" }), { wait: 900, before: 500 });
            await reader.click(page.getByTestId("export"), { wait: 1300, before: 600 });
            await reader.download(page.getByTestId("export-xlsx"));
        },
    },

    echarts: {
        app: "service-desk",
        demo: { module: "ECharts", command: "New-UDEChartShowcase" },
        path: "tickets",
        ready: "canvas",
        command: "New-UDEChart -Data $perDay -Type bar -X Day -Y Tickets -GroupBy Team -Stacked `\n    -Height 380px -Brush -OnSelect $filterTable -OnClick $showCause",
        async play(reader, { page }) {
            const tool = async (x, wait) => {
                await reader.move(x, 201, 900);
                await reader.clickHere(wait);
            };
            await reader.wait(3200);
            await tool(1156, 1900); // as lines
            await tool(1186, 1600); // as bars
            await reader.move(945, 400, 900);
            for (let i = 0; i < 5; i++) {
                await page.mouse.wheel(0, -120);
                await reader.wait(330);
            }
            await reader.wait(2200);
            for (const wait of [2300, 1200]) {
                await reader.move(768, 543, 700); // a team in the legend: off, then on
                await reader.clickHere(300);
                await reader.move(620, 125, wait);
            }
            await reader.move(925, 470, 1700);
            await reader.clickHere();
            await page.getByText("What came in on").waitFor();
            await reader.wait(2600);
            await reader.move(395, 420, 2400);
            await reader.click(page.getByText("Close", { exact: true }).last(), { wait: 1200 });
            await tool(1096, 500); // select a range
            await reader.drag({ x: 788, y: 300 }, [{ x: 930, y: 330 }, { x: 1064, y: 360 }], { wait: 2600 });
            await reader.click(page.locator("th", { hasText: "Category" }).first(), { wait: 1000, before: 700 });
            await reader.clickHere(600);
            await reader.move(760, 690, 2600);
            await tool(1329, 2200); // save as Excel
        },
    },

    pivot: {
        app: "weather",
        demo: { module: "Pivot", command: "New-UDPivotShowcase" },
        path: "weather",
        ready: ".pk-field",
        command: "New-UDPivotReport -Id 'weather' -Data $weather -FieldDefaults $fields `\n    -FieldList Open -TemplateStore Browser -Height 750px",
        async play(reader, { page }) {
            const part = (id) => page.getByTestId(id);
            const field = (name) => page.locator(`.pk-field[data-field="${name}"]`).first();
            const zone = (name) => page.locator(`[data-zone="${name}"]`).first();
            const put = async (name, target, wait, dx) => reader.drag(await reader.placeOf(field(name), 40), [await reader.placeOf(zone(target), dx)], { wait });

            await reader.wait(2200);
            await put("Continent", "rows", 1000);
            await put("Date", "cols", 1000);
            await put("Mean \u00b0C", "values", 2000);
            for (const id of ["chip-menu-Average of Mean \u00b0C", "cond-colorScale", "topic-scaleColors"]) await reader.click(part(id), { wait: 450 });
            await reader.click(page.locator('[data-pk-item="scale-blueOrange"]'), { wait: 900 });
            await reader.escape(2);
            await reader.wait(1300);

            await reader.click(part("show-both"));
            await page.locator('[data-testid="pivot-chart"] canvas').first().waitFor();
            await reader.wait(2800);
            await reader.click(part("show-table"), { wait: 900 });
            await put("Country", "rows", 1300, (await zone("rows").boundingBox()).width - 30);

            await reader.click(part("chip-menu-Continent"), { wait: 450 });
            await reader.click(part("topic-filter"), { wait: 800 });
            await reader.click(page.getByRole("button", { name: "Only: Europe" }), { wait: 900 });
            await reader.escape(2);
            await reader.wait(1800);
            const italy = page.locator('[data-testid="pivot-table"] tr', { hasText: "Italy" }).locator("td.pk-clickable").nth(2);
            await reader.click(italy, { wait: 1500, before: 800 });
            await reader.click(part("drill-enlarge"), { wait: 2800 });
            await reader.click(part("drill-panel").getByRole("button", { name: "Close" }), { wait: 900 });

            await reader.click(part("views"), { wait: 450 });
            await reader.click(part("save-as"));
            await page.keyboard.type("Europe by country", { delay: 70 });
            await page.keyboard.press("Enter");
            await reader.wait(1700);
            await reader.escape();
            await reader.click(part("export"), { wait: 1300 });
            await reader.download(part("export-xlsx"));
        },
    },

    eventcalendar: {
        app: "patch-calendar",
        demo: { module: "EventCalendar", command: "New-UDEventCalendarShowcase" },
        path: "plan",
        ready: ".udec-event",
        command:
            "New-UDEventCalendar -Id 'plan' -Events $events -Resources $servers `\n    -View ResourceTimelineDay -Views ResourceTimelineDay, DayGridMonth `\n" +
            "    -SlotDuration '03:00' -Types $types -TypeFilter -Export Ics, Csv, Xlsx `\n    -Date $saturday -Locale en-GB -Height 720px -OnChange $save",
        async play(reader, { page }) {
            const event = (title) => page.locator(".udec-event", { hasText: title });
            await reader.wait(2200);
            await reader.click(event("Full backup").first(), { wait: 1600, before: 500 });
            await reader.moveTo(page.locator(".udec-history-run").nth(2), 2200);

            // the patches in the lowest row lie on a backup: to the right, by their own length
            const boxes = await Promise.all((await event("Patches").all()).map((patch) => patch.boundingBox()));
            const patch = boxes.sort((a, b) => b.y - a.y)[0];
            const from = { x: patch.x + 70, y: patch.y + patch.height / 2 };
            await reader.drag(from, [{ x: from.x + patch.width, y: from.y }]);
            await reader.move(560, 690, 3000);

            await reader.click(reader.button("Month"), { wait: 2000, before: 500 });
            await reader.click(reader.button("Backup").first(), { wait: 3000, before: 500 });
            await reader.click(reader.button("Export"), { wait: 1000, before: 500 });
            await reader.download(page.getByRole("menuitem", { name: /ICS/ }));
        },
    },

    survey: {
        app: "server-order",
        demo: { module: "Survey", command: "New-UDSurveyShowcase" },
        path: "order",
        ready: ".sd-root-modern",
        command:
            "New-UDSurveyField -Name window -Type Select -Label 'Maintenance window' -Required `\n" +
            "    -Options 'Saturday night', 'Sunday morning' -SameLine `\n    -VisibleIf { $Item.environment -eq 'Production' }",
        async play(reader, { page }) {
            const server = (index) => page.locator("[data-name=servers] .sd-paneldynamic__panel-wrapper").nth(index);
            const name = (index) => server(index).getByRole("textbox", { name: "Server name" });
            const environment = (index, text) => server(index).getByText(text, { exact: true });

            await reader.wait(1500);
            await reader.type(page.getByRole("textbox", { name: "Owner" }), "team@example.com");
            await reader.type(name(0), "srv-app07");
            await reader.click(environment(0, "Test"), { wait: 700 });
            await choose(reader, server(0), "Size", /^Small/);

            await reader.click(reader.button("Add a server"), { wait: 900 });
            await reader.type(name(1), "srv-app07");
            await reader.click(environment(1, "Production"), { wait: 1700 });
            await choose(reader, server(1), "Size", /^Extra large/);
            await choose(reader, server(1), "Maintenance window", "Sunday morning");

            await reader.click(reader.button("Review"), { wait: 2600, before: 400 });
            await reader.type(name(1), "srv-app08", { replace: true, wait: 700 });
            await reader.click(reader.button("Review"), { wait: 3200 });
            await reader.click(reader.button("Order servers"), { before: 500 });
            await page.getByText(/^Ordered for/).first().waitFor();
            await reader.move(1380, 700, 3000);
        },
    },

    media: {
        app: "server-rooms",
        demo: { module: "Media", command: "New-UDMediaShowcase" },
        path: "start",
        ready: ".swiper-slide-active",
        command:
            "New-UDCarousel -Id 'sites' -Label 'Sites' -Type Coverflow -Index 2 -FullWidth `\n" +
            "    -Height '400px' -Locale en-GB -Slides $slides -OnChange $showFigures",
        async play(reader, { page }) {
            const heading = (text) => page.getByText(text, { exact: true });
            await reader.wait(2600);
            await reader.click(reader.button("Next slide"), { wait: 2600 });
            await reader.click(reader.button("Next slide"), { wait: 2300, before: 100 });
            await reader.click(reader.button("Go to slide 2"), { wait: 2600 });

            await reader.scrollTo(heading("What did the weekend change?"));
            const racks = await page.locator("#compareSection").boundingBox();
            const line = (share) => ({ x: racks.x + racks.width * share, y: racks.y + 310 });
            await reader.drag(line(0.5), [line(0.93), line(0.06), line(0.4)]);

            await reader.scrollTo(heading("What does it look like there?"));
            await reader.click(page.getByRole("button", { name: /^Enlarge: The racks on Friday/ }), { wait: 2000, before: 500 });
            await reader.click(reader.button("Next picture"), { wait: 1700 });
            for (const wait of [700, 900]) await reader.click(reader.button("Zoom in"), { wait, before: 150 });
            await reader.drag({ x: 900, y: 300 }, [{ x: 520, y: 560 }]);
            for (const wait of [500, 900]) await reader.click(reader.button("Zoom out"), { wait, before: 150 });
            await reader.click(reader.button("Start slideshow"), { wait: 5200, before: 400 });
            await reader.click(reader.button("Close"), { wait: 1100 });

            await reader.scrollTo(heading("Can I walk through it?"), 30);
            const film = await page.locator("#videoSection video").boundingBox();
            const playButton = [film.x + 34, film.y + film.height - 34];
            await reader.move(film.x + film.width / 2, film.y + film.height / 2, 500);
            await reader.clickHere(1900);
            await reader.move(...playButton);
            await reader.clickHere(700);
            const settings = page.locator(".media-settings-menu-trigger").first();
            const choice = (text) => page.locator("[role=menuitemradio]", { hasText: text }).first();
            for (const [menu, entry] of [[/Captions/, "Deutsch"], [/Speed/, "1.5"]]) {
                await reader.click(settings, { wait: 900 });
                await reader.click(page.getByRole("menuitem", { name: menu }), { wait: 900 });
                await reader.click(choice(entry), { wait: 900 });
                await reader.escape(2);
            }
            await reader.move(...playButton);
            await reader.clickHere(1500);
            await page.waitForFunction(() => document.querySelector("#videoSection video").ended);
            await reader.move(330, 830, 3000);
        },
    },

    gantt: {
        app: "data-centre-move",
        demo: { module: "Gantt", command: "New-UDGanttShowcase" },
        path: "plan",
        ready: ".wx-bar",
        command:
            "New-UDGantt -Id 'move' -Tasks $tasks -Date $monday -Locale en-GB `\n" +
            "    -Columns title, start, end -Export Xlsx, Csv -HighlightWeekend -Height 620px `\n    -OnChange $save",
        async play(reader, { page }) {
            const bar = (title) => page.locator(".wx-bar", { hasText: title }).first();
            await reader.wait(1800);
            await delay(reader, bar("Delivery of"), 3, 6);
            await reader.move(330, 410, 2200);
            await reader.click(page.getByText("Mount and cable").first(), { wait: 3600, before: 500 });
            await delay(reader, bar("Mount and"), 3, 5);
            await reader.move(330, 640, 2600);
            await reader.click(reader.button("Roadmap"), { wait: 2600, before: 850 });
            await reader.click(page.getByRole("button", { name: "Export" }).first(), { wait: 1000, before: 850 });
            await reader.download(page.getByRole("menuitem", { name: /XLSX/ }));
        },
    },

    commandpalette: {
        app: "helpdesk",
        demo: { module: "CommandPalette", command: "New-UDCommandPaletteShowcase" },
        path: "tickets",
        ready: ".udcommandpalette-open",
        command:
            "New-UDCommandPalette -Id 'palette' -Pages $pages -Sources `\n" +
            "    (New-UDCommandSource -Name 'Servers'   -OnSearch $findServer),`\n" +
            "    (New-UDCommandSource -Name 'People'    -OnSearch $findPerson),`\n" +
            "    (New-UDCommandSource -Name 'Customers' -OnSearch $findCustomer),`\n" +
            "    (New-UDCommandSource -Name 'Tickets'   -OnSearch $findTicket),`\n" +
            "    (New-UDCommandSource -Name 'Archive'   -OnSearch $findReport)",
        async play(reader, { page, theme }) {
            const option = (name) => page.getByRole("option", { name });
            // what answers first is selected, so the way to an entry differs
            const select = async (name) => {
                const [from, to] = await page.getByRole("option").evaluateAll((all, text) =>
                    [all.findIndex((one) => one.ariaSelected === "true"), all.findIndex((one) => one.textContent.includes(text))], name);
                for (let i = from; i !== to; i += Math.sign(to - from)) await reader.press(to > from ? "ArrowDown" : "ArrowUp", 500);
            };
            const field = page.locator(".udcommandpalette-input");
            const find = async (text, wait) => {
                await reader.press("Control+K", 700);
                await field.waitFor();
                await reader.write(text, wait);
            };
            await reader.wait(1500);
            // one word searches everywhere, and the slow archive holds up nobody
            await find("web", 300);
            await option("Web shop shows an error").waitFor();
            await reader.wait(2200);
            await select("srv-web02");
            await reader.wait(1500);
            // a hit leads on into the app: the page of a server
            await reader.press("ArrowRight", 1300);
            await reader.press("Enter", 300);
            await page.getByText("The web shop does not answer").waitFor();
            await reader.wait(2600);
            // and a ticket in a modal
            await find("inc:web", 300);
            await option("Webcam does not start").waitFor();
            await reader.wait(1100);
            await reader.press("Enter", 300);
            await reader.button("Take it").waitFor();
            await reader.wait(1500);
            await reader.click(reader.button("Take it"), { wait: 300 });
            await page.getByText("INC-2041 is yours.").waitFor();
            await reader.wait(1700);
            // the help: what can be searched, and the keys
            await reader.press("Control+K", 1900);
            await reader.press("?", 3600);
            await page.getByText("Close the palette", { exact: true }).evaluate((row) => row.scrollIntoView({ behavior: "smooth", block: "center" }));
            await reader.wait(3200);
            await reader.escape(3);
            // one of these keys leads to the servers, and an address there opens the palette
            await reader.press("g s", 300);
            await page.getByText("203.0.113.53").first().waitFor();
            await reader.wait(1300);
            await reader.click(page.getByText("203.0.113.53").first(), { wait: 300, before: 600 });
            await option("srv-dns03").waitFor();
            await reader.wait(1300);
            await reader.press("ArrowDown", 800);
            await reader.press("ArrowDown", 1300);
            await reader.escape(3);
            const other = theme === "dark" ? "light" : "dark";
            await find(other, 900);
            await reader.press("Enter", 300);
            await page.locator(`html[data-theme="${other}"]`).waitFor();
            await reader.wait(1700);
            await find("tour", 900);
            await reader.press("Enter", 300);
            await page.locator(".driver-popover-next-btn").first().waitFor();
            await reader.wait(2600);
            await reader.click(page.locator(".driver-popover-next-btn").first(), { wait: 2200, before: 400 });
        },
    },

    tour: {
        app: "machine-portal",
        demo: { module: "Tour", command: "New-UDTourShowcase" },
        path: "machines",
        ready: "#machineList",
        command:
            "New-UDTourStep -Element 'newMachine' -Title 'Order a machine' `\n" +
            "    -Text 'Try it: the tour waits for you.' `\n    -Instruction 'Click New machine.' -AdvanceOn Click",
        async play(reader, { page }) {
            const next = page.locator(".driver-popover-next-btn").first();
            await reader.wait(2000);
            await reader.click(page.getByText("Take the tour").first(), { wait: 2600, before: 850 });
            await reader.click(next, { wait: 2600, before: 500 });
            await reader.click(next, { wait: 2800, before: 500 });
            await reader.click(page.locator("#newMachine"), { before: 700 });
            await page.getByText("4 of 5").waitFor();
            await reader.wait(2600);
            await reader.click(next, { wait: 2600, before: 500 });
            await reader.click(next, { wait: 1500, before: 500 });
            await page.getByText("1 of 3").waitFor();
            await reader.move(1000, 760, 3000);
        },
    },

    workshop: {
        app: "joinery",
        path: "orders",
        ready: ".wx-bar",
        command: [
            "New-UDEChart      -Id 'wood' -Data $all -Type bar -X Wood -Y Price -OnClick $filter",
            "New-UDGantt       -Id 'plan' -Tasks $tasks -OnTaskClick $label",
            "New-UDSurvey      -Id 'order' -Content $questions -OnFinish $save",
            "New-UDNumber      -Id 'worth' -Value $total -Format 'currency:EUR'",
            "New-UDBarcode     -Type QRCode -Value $address",
        ].join("\n"),
        async play(reader, { page }) {
            const chart = await page.locator("#wood canvas, canvas").first().boundingBox();
            await reader.wait(3000);
            for (const wait of [3000, 1500]) {
                await reader.move(chart.x + chart.width * 0.83, chart.y + chart.height * 0.7, 600); // walnut
                await reader.clickHere(wait);
            }
            await reader.click(page.locator("#newOrder"), { wait: 1600, before: 500 });
            await reader.type(page.getByRole("textbox", { name: "Customer" }), "Keller");
            await reader.click(page.getByText("Desk", { exact: true }).last(), { wait: 1300 });
            await reader.click(page.getByText("Walnut", { exact: true }).last(), { wait: 800 });
            await reader.type(page.getByRole("spinbutton").first(), "4", { replace: true, wait: 900 });
            await reader.click(page.getByRole("button", { name: "Take the order" }), { wait: 400 });
            await page.getByText(/^Order 1046/).first().waitFor();
            await reader.move(700, 850, 3600);
            await reader.click(page.locator(".wx-bar", { hasText: "Desk" }).last(), { wait: 3800, before: 700 });
        },
    },
};
