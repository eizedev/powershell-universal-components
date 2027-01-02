# Accessibility

I want the people who read an app built with these modules to be able to use it with a keyboard, a
screen reader or a touch screen. A barrier that a module causes is a bug.

Each module wraps a library and offers what that library offers.

## What the modules offer

- **ECharts**: `New-UDEChart` gives the chart ECharts' generated description for screen readers.
  `-Decal` adds patterns, so series do not rely on colour alone; it is off by default
  ([Themes](https://powershell-universal-components.eize.dev/echarts/themes/)).
  Labels inside filled shapes take dark or white text, whichever contrasts more
  ([Labels on filled shapes](https://powershell-universal-components.eize.dev/echarts/labels/#labels-on-filled-shapes)).
  A Pareto chart dims the bars after its threshold to half opacity by default; their value labels
  keep full contrast, and `--psu-chart-pareto-dim-opacity` sets the dimming
  ([Bars](https://powershell-universal-components.eize.dev/echarts/bars/)).
- **Pivot**: `New-UDPivotReport` is the pivotkit report, for the pivotkit version the module bundles.
  It works with the keyboard, names its controls and has a text alternative for the chart. See
  pivotkit's [Keyboard and screen readers](https://pivotkit.eize.dev/use/keyboard/). `-Label` names
  the report for screen readers.
- **EventCalendar**: `New-UDEventCalendar` draws EventCalendar's grid
  ([Themes and layout](https://powershell-universal-components.eize.dev/eventcalendar/themes/)).
  - Events are buttons that Tab reaches; Enter opens the detail panel, whose links and buttons
    (actions, Delete) work with the keyboard. The event the panel shows carries `aria-current="true"`
    and a ring, not only a colour.
  - The toolbar is the module's own, and Tab follows its visual order: search, the type filter
    (buttons with `aria-pressed`), Export, Enlarge and Full screen (Escape leaves the last two), then
    back, forward, Today and the views (the active one with `aria-pressed`).
  - Export is a menu button (arrows, Home, End; Escape closes it and returns the focus).
  - Icons are hidden from screen readers. A button that shows only its icon keeps its name and shows
    it as a tip on hover and focus.
  - A status line in a polite live region says when a search or the type filter hides every event,
    and when the events or details could not be loaded.
  - Every control shows a whole focus ring that no neighbour or scrolling box cuts off (a browser test
    reads its pixels), except in Firefox ([#464](https://github.com/eizedev/powershell-universal-components/issues/464)).
  - The panel's collapse button stays focused and says its state with `aria-expanded`.
  - The divider between calendar and panel is a separator whose value is the panel's share, also as
    text. The arrow keys move it in steps of 2 %; Home gives the panel its least width, End its most.
  - A run history is one Tab stop on its newest bar; the arrow keys, Home and End move between the
    bars. Each shows its date, value and state in a tip, also read as its name. Failed runs are
    striped too, where the bar has room for it. A run over plan differs from one within it in colour, and its tip says so.
  - Contrast: the default type colours reach 4.5:1 against the default background in light and dark,
    an event's text 4.5:1 on its tint, the selected view's text 4.5:1 on its fill, and muted text
    (times, the days outside the month) 4.5:1 on the background. A chip too short for its text keeps
    it as its name and tip.
- **Perspective**: `New-UDPerspective` adds a toolbar with named buttons. The viewer itself is
  Perspective's ([For the app](https://powershell-universal-components.eize.dev/perspective/using/#for-the-app)).
- **Survey**: `New-UDSurvey` shows SurveyJS's fields, with labels and a mark at required ones.
  - After a change of step the focus goes to the form, after a failed check to the first field with an
    error, and after a failed list to its Try again button.
  - A line under a field with a list says in text whether it waits, loads or has failed.
  - The marks that turn while something loads stand still for readers who asked for reduced motion.
- **Media** ([Media](https://powershell-universal-components.eize.dev/media/)):
  - The buttons and dots of a carousel have names, and the arrow keys change the slide. Slides that are not in view are
    out of reach for Tab and screen readers. Automatic change has a button that stops it.
  - A number is read as its value, not digit by digit.
  - The pictures of a gallery are buttons. In full size, the arrow keys, Escape and the zoom work with the keyboard, and
    closing returns the focus.
  - The line between two pictures is a slider for the arrow keys.
  - The video player has buttons and keys for play, sound and full screen, and shows subtitles where the app gives them.
  - Nothing rolls, slides or starts by itself for readers who asked for reduced motion.
  - `New-UDCarouselSlide` warns about a picture without `-Alt`, and `New-UDGalleryImage` asks for it.
- **Gantt** ([Gantt charts](https://powershell-universal-components.eize.dev/gantt/)):
  - The arrow keys select a task and open or close a phase, Enter opens its details, and keys move, copy and delete it
    ([Keys](https://powershell-universal-components.eize.dev/gantt/readers/#keys)).
  - Dates, parent, type and dependencies can all be changed in a form, without a pointer.
  - The form and the question before a delete are dialogs of the browser. They hold the focus and give it back.
  - A task whose dates do not fit its dependencies has a sign with a text, not only a colour.
  - Status lines say that a search found nothing, that a change is being saved, and that it failed.
- **Tour**: `New-UDTour` moves the focus into its window with each step and back at the end. The arrow
  keys lead through it, Escape ends it, and messages are marked up for screen readers
  ([Keyboard and screen readers](https://powershell-universal-components.eize.dev/tour/themes/#keyboard-and-screen-readers)).
- **Barcode**: a code is a picture with a name for screen readers, from `-Label` or its type and content
  ([Keyboard and screen readers](https://powershell-universal-components.eize.dev/barcode/themes/#keyboard-and-screen-readers)).
- **Command palette**: everything works with the keyboard alone, and the focus stays in its text field. A screen reader hears the selected
  entry, how many hits a source has, and when one does not answer
  ([Keyboard and screen readers](https://powershell-universal-components.eize.dev/commandpalette/themes/#keyboard-and-screen-readers)).

## How it is checked

- The browser tests run the documentation site in Chromium, Firefox and WebKit. They run the
  showcase apps only when a PowerShell Universal instance is set.
- Few of these tests check accessibility, and none runs with a real screen reader.
- pivotkit's own tests cover the pivot report
  ([pivotkit's ACCESSIBILITY.md](https://github.com/eizedev/pivotkit/blob/main/ACCESSIBILITY.md)).

No module claims a WCAG conformance level. Colours that an app's theme sets are not checked.

## Supported environments

The PowerShell Universal versions and browsers under
[Compatibility](https://powershell-universal-components.eize.dev/compatibility/).

## Known limitations

- You cannot reach an ECharts chart's points, tooltips or toolbox buttons with the keyboard. Show the
  data beside it, for example in a table
  ([Limits](https://powershell-universal-components.eize.dev/echarts/security/#limits)).
- Some of the twelve default ECharts colours are close to each other for readers with a colour vision
  deficiency, above all the last four. Name the series beside their lines, or use `-Decal`.
- The pivot report's limitations are in pivotkit's
  [ACCESSIBILITY.md](https://github.com/eizedev/pivotkit/blob/main/ACCESSIBILITY.md#known-limitations).
- An event calendar's events cannot be moved, resized or created with the keyboard, only with a
  pointer: measured on PSU 2026.3.5 in Chromium, where arrow keys (also with Shift, Alt or Ctrl) and
  Space change nothing on a focused event. An app that edits events offers a form for it as well,
  for example a `-OnAction` that opens a modal. The calendar is not tested with a screen reader.
- In Firefox, an event calendar's scrolling box is a Tab stop of its own, and its focus ring is cut
  off at the left and right ([#464](https://github.com/eizedev/powershell-universal-components/issues/464)).
- While an event calendar is enlarged, or a barcode fills the window of a browser without a full
  screen, Tab can move to the page's controls behind it; Escape or the button leaves the large view
  ([#461](https://github.com/eizedev/powershell-universal-components/issues/461)).
- The survey form is not tested with a screen reader. The field types that only a definition offers, such as a drawn
  signature or a matrix, are not checked with a keyboard either. A ranking is sorted with the arrow keys.
- The media components are not tested with a screen reader.
- The Gantt chart is not tested with a screen reader. Its right-click menu is for a pointer only; everything in it also has
  a key, a button or a field in the form.
- On a phone, a long title in the Gantt chart's table is cut off. The detail panel shows it in full.
- The tour, barcode and command palette modules are not tested with a screen reader.
- The Perspective viewer is not tested with a keyboard or a screen reader here.

## Report a barrier

Open an
[accessibility issue](https://github.com/eizedev/powershell-universal-components/issues/new?template=accessibility.yml).
Say what you tried to do, what happened, and which browser and assistive technology you used.
You do not need to tell me anything about yourself. Leave out real data. If the barrier is in
pivotkit itself, I move the issue there.
