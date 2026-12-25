---
description: "Tasks from other tools in New-UDGantt: a button in a PSU table that adds a ticket to the plan, and a PSU endpoint for webhooks and scripts."
---

# Tasks from other tools

Often the work is known already: as a ticket, on a DevOps board, or in an Excel file. An app can put it into the plan, so
nobody types it again. `Add-Step`, `Get-Step` and `Get-Ticket` stand for your own commands.

## From another component of the app

`Set-UDGanttData` works from every script block of the app, so any PSU component can fill the plan. Here a table of
tickets has a button in each row:

```powershell
New-UDTable -Data (Get-Ticket) -Columns @(
    New-UDTableColumn -Property Title
    New-UDTableColumn -Property Id -Title 'Plan' -Render {
        $ticket = $EventData.Id
        New-UDButton -Text 'Add' -OnClick {
            Add-Step -Ticket $ticket    # reads the ticket again and stores it as a task
            Set-UDGanttData -Id 'plan' -Tasks (Get-Step | ConvertTo-UDGanttData)
        }
    }
)
```

The Migration page of the [showcase](demo.md) does this with a question before it adds, and offers a row only once.

## From a webhook or a script

A tool that calls PSU by itself, such as a webhook, needs an endpoint that stores the task:

```powershell
New-PSUEndpoint -Url '/plan/tasks' -Method Post -Authentication -Endpoint {
    param([Parameter(Mandatory)][string]$Title, [Parameter(Mandatory)][datetime]$Start, [Parameter(Mandatory)][datetime]$End)
    Add-Step -Title $Title -Start $Start -End $End
}
```

An open chart shows such a task when it asks for its tasks again:
[New data from PowerShell](data.md#new-data-from-powershell).

Check every value that comes in, as for the chart's own events ([Security](events.md#security)).

Next: [Export](export.md).
