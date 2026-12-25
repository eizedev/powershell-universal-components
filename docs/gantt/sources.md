---
description: "Tasks from other tools in New-UDGantt: a button in a PSU table that adds an issue to the plan, a PSU endpoint for webhooks and scripts, and dates from a REST API."
---

# Tasks from other tools

Often the work is known already. New issues come in through GitLab, GitHub or a ticket system, somebody marks some of
them with a label such as `roadmap`, and then somebody decides which of them go into the plan. An app can offer them
below the chart, so nobody types them again. `Add-Step`, `Get-Step`, `Get-Issue` and `Test-PlanEditor` stand for your own commands.

## From another component of the app

`Set-UDGanttData` works from every script block of the app, so any PSU component can fill the plan. Here a table of
issues has a button in each row:

```powershell
New-UDTable -Data (Get-Issue -Label 'roadmap') -Columns @(
    New-UDTableColumn -Property Title
    New-UDTableColumn -Property Id -Title 'Plan' -Render {
        $issue = $EventData.Id
        New-UDButton -Text 'Add' -OnClick {
            $ErrorActionPreference = 'Stop'
            if (-not (Test-PlanEditor)) { throw 'No access' }    # your own check, see Security
            Add-Step -Issue $issue    # reads the issue again and stores it as a task
            Set-UDGanttData -Id 'plan' -Tasks (Get-Step | ConvertTo-UDGanttData)
        }
    }
)
```

Convert the tasks as for the chart, with the same `-Fields` and `-Details`.

A task needs a start, and an issue often has only an estimate. Let the app suggest the dates, for example from today
for as many working days as the estimate says. In a chart with `-OnChange`, the reader then drags the bar or double-clicks it to
set the real ones.

The Migration page of the [showcase](demo.md) does this. It shows the suggested dates in a question before it adds, and
offers an issue only once. The details of the task then open the text of the issue. A link to your tracker fits there too:
`-Details { @{ Issue = @{ text = $_.Issue; url = $_.IssueUrl } } }`.

## From a webhook or a script

A tool that calls PSU by itself, such as a webhook, needs an endpoint that stores the task:

```powershell
New-PSUEndpoint -Url '/plan/tasks' -Method Post -Authentication -Role 'Planner' -Endpoint {
    param([Parameter(Mandatory)][ValidateLength(1, 100)][string]$Title, [Parameter(Mandatory)][datetime]$Start, [Parameter(Mandatory)][datetime]$End)
    $ErrorActionPreference = 'Stop'
    if ($End -lt $Start) { throw 'The end lies before the start.' }
    Add-Step -Title $Title -Start $Start -End $End
}
```

An open chart shows such a task when it asks for its tasks again:
[New data from PowerShell](data.md#new-data-from-powershell).

`-Role` names who may call it. Check every value that comes in, as for the chart's own events ([Security](events.md#security)).

## Dates from a REST API

`Invoke-RestMethod` and `ConvertFrom-Json` turn a text with an offset such as `+01:00` into the server's time before the
module sees it. On a server in UTC, `2026-12-14T00:00:00+01:00` becomes 23:00 on the 13th. A text with `Z` stays in UTC.
Convert both to the time zone of the plan:

```powershell
$inZone = { param($date) if ($date -match '(Z|[+-]\d\d:\d\d)$') { [TimeZoneInfo]::ConvertTimeBySystemTimeZoneId([datetimeoffset]$date, 'Europe/Berlin') } else { $date } }
$tasks = Invoke-RestMethod $uri | ConvertTo-UDGanttData -Start { & $inZone $_.Start } -End { & $inZone $_.End }
```

To show the dates as the API wrote them, keep their text. That is right for whole days the API sends as midnight in UTC.
It needs PowerShell 7.5: `(Invoke-WebRequest $uri).Content | ConvertFrom-Json -DateKind String`.

Next: [Export](export.md).
