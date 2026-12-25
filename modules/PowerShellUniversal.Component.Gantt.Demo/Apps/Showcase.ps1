<#
    Showcase app for PowerShellUniversal.Component.Gantt: three pages with generated data.
    Migration: a server migration with dependencies that a reader edits, with a form that adds a task.
    Rollout: an update in rings; the sites of a ring load when it is opened, and the panel shows a PSU table
    with the devices. Roadmap: initiatives over the quarters with their details.

    Dates are counted from the current week. The plan of the Migration page lives in $Session, in the
    server's memory for the reader's session: each reader edits only their own, nothing is written to disk.

    Use it through the module (an app's content is then: New-UDGanttShowcase), or copy this file and
    Edit-MigrationPlan.ps1 into one folder and let an app's content run it: & '<folder>/Showcase.ps1'.
#>

$today = [datetime]::SpecifyKind((Get-Date).Date, 'Unspecified')
$monday = $today.AddDays(-(([int]$today.DayOfWeek + 6) % 7))
# PSU leaves no space between a text and what follows it
$introStyle = @{ marginBottom = '16px' }

#region Migration data
# the functions that change the plan are in a file of their own; each handler loads it
$migrationFile = Join-Path $PSScriptRoot 'Edit-MigrationPlan.ps1'
$migrationTypes = [ordered]@{ plan = 'Planning'; work = 'Work'; test = 'Test' }
# Week and Days: the first week from the current one, the weekday (0 = Monday) and the length in days
$migrationSeed = @'
Id,Title,Kind,Type,Parent,Week,Day,Days,Progress,Owner,After
prepare,Preparation,summary,,,-3,0,19,0,Kim Vogt,
inventory,List servers and shares,task,plan,prepare,-3,0,5,100,Kim Vogt,
sizing,Size the new cluster,task,plan,prepare,-2,0,3,100,Alex Roth,inventory
order,Order the hardware,task,plan,prepare,-2,3,9,80,Alex Roth,sizing
approved,Change approved,milestone,plan,prepare,-1,4,0,0,Kim Vogt,order
build,Build,summary,,,0,0,19,0,Sam Lind,
rack,Mount and cable,task,work,build,0,0,3,60,Sam Lind,approved
cluster,Set up the cluster,task,work,build,0,3,6,20,Sam Lind,rack
backup,Connect backup and monitoring,task,work,build,1,2,3,0,Noa Berg,cluster
failover,Failover test,task,test,build,2,0,5,0,Sam Lind,backup
move,Migration,summary,,,3,0,19,0,Noa Berg,
pilot,Move the pilot servers,task,work,move,3,0,5,0,Noa Berg,failover
files,Move the file servers,task,work,move,4,0,5,0,Sam Lind,pilot
sql,Move the databases,task,work,move,4,2,8,0,Alex Roth,pilot
check,Check with the departments,task,test,move,5,3,2,0,Kim Vogt,files
live,Everything runs on the new cluster,milestone,test,move,5,4,0,0,Kim Vogt,check
retire,Retire the old servers,task,work,,6,0,10,0,Sam Lind,live
'@ | ConvertFrom-Csv
#endregion

#region Rollout data
$rings = @(
    [pscustomobject]@{ Id = 'ring0'; Title = 'Ring 0: IT'; Day = -7; Days = 5; Sites = 'Headquarters'; Devices = 40; Done = 100 }
    [pscustomobject]@{ Id = 'ring1'; Title = 'Ring 1: pilot users'; Day = 0; Days = 5; Sites = 'Headquarters', 'Harbour office'; Devices = 160; Done = 55 }
    [pscustomobject]@{ Id = 'ring2'; Title = 'Ring 2: offices'; Day = 9; Days = 10; Sites = 'Headquarters', 'Harbour office', 'Hill office', 'Lake office'; Devices = 900; Done = 0 }
    [pscustomobject]@{ Id = 'ring3'; Title = 'Ring 3: production'; Day = 23; Days = 12; Sites = 'Plant north', 'Plant south'; Devices = 420; Done = 0 }
)
$ringTasks = foreach ($ring in $rings) {
    [pscustomobject]@{
        Id = $ring.Id; Title = $ring.Title; Type = 'ring'; Kind = 'summary'; HasChildren = $true; Progress = $ring.Done; Devices = $ring.Devices
        Start = $monday.AddDays($ring.Day); End = $monday.AddDays($ring.Day + $ring.Days - 1)
    }
}
$ringTasks += [pscustomobject]@{ Id = 'done'; Title = 'All devices up to date'; Type = 'gate'; Kind = 'milestone'; Progress = 0; Devices = $null; Start = $monday.AddDays(36); End = $null }
$rolloutTypes = [ordered]@{ ring = 'Ring'; site = 'Site'; gate = 'Gate' }
#endregion

#region Roadmap data
$quarter = [datetime]::new($today.Year, 3 * [math]::Floor(($today.Month - 1) / 3) + 1, 1)
# Month and Months: the first month from the start of the current quarter, and the length; 0 is a milestone
$initiatives = @'
Id,Title,Type,Parent,Month,Months,Progress,Owner,Budget,Goal
identity,One sign-in for everything,security,,-3,8,60,Team Identity,120000,Every application uses the same sign-in.
mfa,Second factor for everyone,security,identity,-3,4,90,Team Identity,40000,No sign-in with a password alone.
apps,Connect the last applications,security,identity,1,4,10,Team Identity,80000,No local accounts are left.
platform,New server platform,platform,,-1,9,35,Team Servers,310000,The old cluster is switched off.
cluster,Cluster and storage,platform,platform,-1,4,70,Team Servers,240000,Room for five years.
workloads,Move the workloads,platform,platform,3,5,0,Team Servers,70000,No downtime in working hours.
switchoff,Old cluster switched off,platform,,8,0,0,Team Servers,0,The room is empty and its power is off.
backup,Backups at a second site,platform,,1,5,0,Team Servers,90000,A fire in one building costs no data.
audit,Audit for the certificate,security,,4,0,0,Team Identity,15000,The auditors find no open point.
automation,Self-service for the departments,service,,2,8,5,Team Automation,95000,Half of all requests need nobody from IT.
portal,Portal with the ten most frequent requests,service,automation,2,4,10,Team Automation,55000,Done in minutes instead of days.
reports,Reports for the departments,service,automation,6,4,0,Team Automation,40000,Everybody sees their own costs.
offices,New network in the branch offices,platform,,3,6,0,Team Network,180000,Every office works at full speed.
workplace,Workplace refresh,service,,5,7,0,Team Workplace,260000,No device is older than four years.
'@ | ConvertFrom-Csv | ForEach-Object {
    $start = $quarter.AddMonths([int]$_.Month)
    $_ | Select-Object Id, Title, Type, Parent, @{ n = 'Progress'; e = { [int]$_.Progress } }, Owner, @{ n = 'Budget'; e = { [int]$_.Budget } }, Goal,
        @{ n = 'Start'; e = { $start } }, @{ n = 'End'; e = { [int]$_.Months -gt 0 ? $start.AddMonths([int]$_.Months).AddDays(-1) : $null } }
}
$roadmapTasks = $initiatives | ConvertTo-UDGanttData -Fields Owner, Budget -Details {
    $id = $_.Id
    [ordered]@{
        Goal   = $_.Goal
        Owner  = $_.Owner
        Budget = '{0:N0} EUR' -f $_.Budget
        Steps  = @($initiatives | Where-Object Parent -EQ $id | Select-Object Title, Owner, @{ n = 'Done'; e = { "$($_.Progress) %" } })
        Links  = @{ text = 'About the module'; url = 'https://powershell-universal-components.eize.dev/gantt/' }
    }
}
#endregion

New-UDApp -Title 'Gantt charts for PowerShell Universal' -Pages @(
    New-UDPage -Name 'Migration' -Url '/migration' -Content {
        New-UDTypography -Variant body2 -Style $introStyle -Text ('A server migration. Drag a bar to move it and its ends to resize it, ' +
            'drag from the point at the end of a bar to another task for a dependency, right-click a task, or click it and choose Edit. On a phone, tap a task and use Edit. Changes are kept for your session only.')
        . $migrationFile
        if ($null -eq $Session:GanttMigration) {
            $plan = @{ Tasks = [ordered]@{}; Links = [ordered]@{} }
            foreach ($row in $migrationSeed) {
                $start = $monday.AddDays(7 * [int]$row.Week + [int]$row.Day)
                $plan.Tasks[$row.Id] = [pscustomobject]@{
                    Id = $row.Id; Title = $row.Title; Kind = $row.Kind; Type = $row.Type; Parent = $row.Parent; Start = $start
                    End = $row.Kind -eq 'milestone' ? $null : $start.AddDays([int]$row.Days - 1); Progress = $row.Kind -eq 'summary' ? $null : [int]$row.Progress; Owner = $row.Owner; Order = $plan.Tasks.Count
                }
                if ($row.After) { $plan.Links["$($row.After)-$($row.Id)"] = [pscustomobject]@{ Id = "$($row.After)-$($row.Id)"; Source = $row.After; Target = $row.Id; Type = 'FinishToStart' } }
            }
            $Session:GanttMigration = $plan
        }
        $chart = @{
            Id = 'migration'; Tasks = ConvertTo-MigrationTask -Plan $Session:GanttMigration; Links = @($Session:GanttMigration.Links.Values)
            Types = $migrationTypes; Columns = [ordered]@{ title = @{ width = 200 }; owner = @{ label = 'Owner'; width = 90 }; progress = @{ width = 110 } }; ColumnMenu = $true
            Markers = @{ $monday.AddDays(18).ToString('yyyy-MM-dd') = 'Change freeze' }
            Search = $true; TypeFilter = $true; Export = 'Xlsx', 'Csv', 'Json'; ExportFileName = 'migration'
        }
        New-UDGantt @chart -OnChange {
            $ErrorActionPreference = 'Stop'
            . $migrationFile
            Set-MigrationChange -Plan $Session:GanttMigration -Data $EventData
        } -OnCreate {
            $ErrorActionPreference = 'Stop'
            . $migrationFile
            $null = Add-MigrationTask -Plan $Session:GanttMigration -Data $EventData
            Send-MigrationPlan -Plan $Session:GanttMigration
        } -OnDelete {
            $ErrorActionPreference = 'Stop'
            . $migrationFile
            # the phases above it can have got other dates
            Set-MigrationChange -Plan $Session:GanttMigration -Data $EventData
            Remove-MigrationTask -Plan $Session:GanttMigration -Id $EventData.id
        } -OnLinkChange {
            $ErrorActionPreference = 'Stop'
            . $migrationFile
            Set-MigrationLink -Plan $Session:GanttMigration -Data $EventData
        }
        New-UDElement -Tag div -Attributes @{ style = @{ marginTop = '16px' } } -Content {
            New-UDTypography -Variant body2 -Style $introStyle -Text 'The chart has a form of its own behind Add task. An app can also use a form made with PSU and send the new task to the chart:'
            New-UDButton -Text 'Add a task with a PSU form' -OnClick {
                Show-UDModal -Header { New-UDTypography -Variant h6 -Text 'New task' } -Content {
                    New-UDForm -Id 'new-task' -SubmitText 'Add' -Content {
                        New-UDTextbox -Id 'new-title' -Label 'Title' -FullWidth
                        New-UDSelect -Id 'new-type' -Label 'Type' -DefaultValue 'work' -FullWidth -Option {
                            foreach ($name in $migrationTypes.Keys) { New-UDSelectOption -Name $migrationTypes[$name] -Value $name }
                        }
                        New-UDTextbox -Id 'new-start' -Label 'Start (yyyy-MM-dd)' -Value (Get-Date).ToString('yyyy-MM-dd') -FullWidth
                        New-UDTextbox -Id 'new-days' -Label 'Length in days' -Value '5' -FullWidth
                    } -OnSubmit {
                        try {
                            $ErrorActionPreference = 'Stop'
                            . $migrationFile
                            $start = Read-MigrationDate $EventData.'new-start'
                            $days = [math]::Clamp([int]$EventData.'new-days', 1, 365)
                            $task = @{ kind = 'task'; title = $EventData.'new-title'; type = $EventData.'new-type'; start = $start.ToString('yyyy-MM-dd'); end = $start.AddDays($days - 1).ToString('yyyy-MM-dd') }
                            $null = Add-MigrationTask -Plan $Session:GanttMigration -Data $task
                            Send-MigrationPlan -Plan $Session:GanttMigration
                            Hide-UDModal
                        }
                        catch { Show-UDToast -Message $_.Exception.Message }
                    }
                }
            }
        }
    }
    New-UDPage -Name 'Rollout' -Url '/rollout' -Content {
        New-UDTypography -Variant body2 -Style $introStyle -Text 'An update in rings. Open a ring to load its sites; click a site for its devices. The bars cannot be changed here.'
        $chart = @{
            Id = 'rollout'; Tasks = $ringTasks | ConvertTo-UDGanttData -Fields Devices; Types = $rolloutTypes; Views = 'Plan'; Scale = 'Day'
            Columns = [ordered]@{ title = @{ width = 200 }; devices = @{ label = 'Devices'; align = 'end'; format = 'integer'; width = 90 }; progress = @{} }
            HighlightWeekend = $true; Holidays = @{ $monday.AddDays(8).ToString('yyyy-MM-dd') = 'Works meeting' }; Search = $true; Export = 'Xlsx', 'Csv'; ExportFileName = 'rollout'
        }
        New-UDGantt @chart -LoadChildren {
            $ring = $rings | Where-Object Id -EQ $EventData.id
            if (-not $ring) { return }
            $length = [math]::Max(1, [math]::Floor($ring.Days / $ring.Sites.Count))
            $place = 0
            $sites = foreach ($site in $ring.Sites) {
                $start = $monday.AddDays($ring.Day + $place++ * $length)
                [pscustomobject]@{
                    Id = "$($ring.Id)-$place"; Title = $site; Type = 'site'; Start = $start; End = $start.AddDays($length - 1)
                    Progress = $ring.Done -eq 55 ? @(100, 10)[$place - 1] : $ring.Done; Devices = [int]($ring.Devices / $ring.Sites.Count)
                }
            }
            $sites | ConvertTo-UDGanttData -Fields Devices
        } -DetailContent {
            if ($EventData.type -ne 'site') { return }
            # a PSU table inside the chart's panel
            $rows = foreach ($n in 1..5) {
                [pscustomobject]@{ Device = 'PC-{0}-{1:00}' -f ([string]$EventData.id -replace '\D'), $n; State = 20 * $n -le $EventData.progress ? 'Updated' : 'Waiting' }
            }
            New-UDTable -Id "devices-$($EventData.id -replace '\W')" -Data @($rows) -Dense -Columns @(
                New-UDTableColumn -Property Device -Title 'Device'
                New-UDTableColumn -Property State -Title 'State'
            )
        }
    }
    New-UDPage -Name 'Roadmap' -Url '/roadmap' -Content {
        New-UDTypography -Variant body2 -Style $introStyle -Text 'The initiatives of a year, quarter by quarter. Click one for its goal and steps, or switch to the plan for the steps on the chart.'
        $chart = @{
            Id = 'roadmap'; Tasks = $roadmapTasks; Views = 'Roadmap', 'Plan'; Types = [ordered]@{ security = 'Security'; platform = 'Platform'; service = 'Service' }
            Columns = [ordered]@{ title = @{ width = 260 }; owner = 'Owner'; budget = @{ label = 'Budget'; align = 'end'; format = 'currency:EUR' }; progress = @{} }
            Markers = @{ $quarter.AddMonths(3).ToString('yyyy-MM-dd') = 'Budget decided' }; Search = $true; TypeFilter = $true; Export = 'Xlsx', 'Json'; ExportFileName = 'roadmap'; Actions = [ordered]@{ ask = 'Ask the owner' }
        }
        New-UDGantt @chart -OnAction {
            Show-UDToast -Message "PowerShell got the action $($EventData.action) for $($EventData.task.title)."
        }
    }
)
