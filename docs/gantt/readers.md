---
title: Work with a plan
description: "For the people who use a Gantt chart of PowerShellUniversal.Component.Gantt: read, move, resize, link, add and delete tasks, zoom and search, with a mouse, a finger or the keyboard."
---

# Work with a plan

For the people who use the chart. Whether you can change a plan, and how, is up to the app: a button
or a menu entry you miss is switched off there. Try everything in the
[live demo](../try.md#gantt): it keeps your changes for your session only.

## In one minute

| You want to | Do this |
| --- | --- |
| see the details of a task | click it; **Show details** beside the chart opens the panel when it is closed |
| move a task | drag the middle of its bar |
| make a task longer or shorter | drag the left or right end of its bar |
| change the progress | select the task, then drag the small tab under its bar; with a finger, hold the tab first |
| change anything else, or type a date | double-click the task, or **Edit** in the details |
| add a task | select the task it belongs below, then **Add task** |
| let a task wait for another one | drag the dot at the end of the first bar to the second bar |
| delete a task or a dependency | select it, then press Delete |

There is no undo. The chart asks before it deletes, unless the app switched the question off. A line under the chart names the old dates after each move.

## Tasks, phases and milestones

- A **task** is a coloured bar. Its left end is the first day, its right end the last one.
- A **phase** is a bar over the tasks that belong to it. It is as long as its tasks, so you cannot drag its ends: make
  a task in it longer, and the phase grows with it. When you move a phase, all its tasks move along.
- A **milestone** is a diamond on one day. It can be moved, but has no length.
- A line with an arrow is a **dependency**: the second task waits for the first. Moving a task does not move
  the tasks that wait for it. The details of a task name a dependency whose dates no longer fit.

## The form

![The Gantt chart in the light theme: the form of a task over the plan, with dates, progress, type and the tasks it depends on](../assets/gantt-form-light.png#only-light)
![The Gantt chart in the dark theme: the form of a task over the plan, with dates, progress, type and the tasks it depends on](../assets/gantt-form-dark.png#only-dark)

**Add task** and **Edit** open the same form. It holds the title, start, end, progress, type, the phase, the
dependencies, and whether the task is shown as a task, a phase or a milestone. The dates have a calendar.

## Find your way

- The buttons above the chart open and close all phases, zoom, fit the plan to the width and go to today.
  Ctrl and the mouse wheel zoom too.
- The search looks through titles and details. The coloured buttons beside it switch types off and on.
- A click on a column's head sorts the table. The third click brings back the order of the plan.
- **Roadmap** shows the top level of the plan, or as many levels as the app sets, over months and quarters.
- On a phone, the first button opens the search and the tools, and the table lies behind the arrow at the left.
  Tap a task to select it, then hold its bar to drag it.

## Keys

| Key | Does |
| --- | --- |
| Up, Down | select the task above or below |
| Right, Left | open or close a phase |
| Enter | what a click does |
| Alt + Shift + Up, Down | move the task among its siblings |
| Alt + Shift + Right, Left | put the task a level deeper or higher |
| Ctrl + C, X, V (Cmd on a Mac) | copy, cut, paste |
| Delete, Backspace | delete the selected tasks or the selected dependency |
| Escape | close the form, the menu, or an enlarged chart |

A right-click on a task opens a menu with the same actions.

Next: [Data and views](data.md), for app authors.
