<#
    Showcase app for PowerShellUniversal.Component.Gantt: four pages with generated data.
    Change: a short plan in days, only to look at. Migration: a server migration over four months with
    dependencies that a reader edits, and a table of new issues from a tracker that go into the plan.
    Rollout: an update in rings; the sites of a ring load when it is opened, and the panel shows a PSU table
    with the devices. Roadmap: initiatives over the quarters with their details.

    Dates are counted from today or from the current week. The plan of the Migration page lives in $Session, in the
    server's memory for the reader's session: each reader edits only their own, nothing is written to disk.

    Use it through the module (an app's content is then: New-UDGanttShowcase), or copy the three files of
    this folder into one folder and let an app's content run it: & '<folder>/Showcase.ps1'.
#>

$today = [datetime]::SpecifyKind((Get-Date).Date, 'Unspecified')
$monday = $today.AddDays(-(([int]$today.DayOfWeek + 6) % 7))
# PSU leaves no space between a text and what follows it
$introStyle = @{ marginBottom = '16px' }
# the longer texts, and Show-DemoText, which shows them in a window; a handler that calls it loads the file again
$textFile = Join-Path $PSScriptRoot 'Show-DemoText.ps1'
. $textFile
$projectTexts = Get-DemoProjectText
$issueTexts = Get-DemoIssueText
# of the pages Change and Migration
$planTypes = [ordered]@{ plan = 'Planning'; work = 'Work'; test = 'Test' }

#region Change data
# Day and Days: the first day from today, and the length in days; 0 is a milestone. After: what has to end before
$changeTasks = @'
Id,Title,Kind,Type,Parent,Day,Days,Progress,After
before,Before the change,summary,,,-5,8,,
plan,Write the plan,task,plan,before,-5,3,100,
backup,Back up all servers,task,work,before,-2,4,60,plan
approved,Change approved,milestone,plan,before,2,0,,backup
window,Change window,summary,,,3,7,,
firewalls,Update the firewalls,task,work,window,3,3,0,approved
switches,Replace the switches,task,work,window,4,3,0,approved
servers,Move the servers,task,work,window,7,3,0,firewalls switches
after,After the change,summary,,,10,6,,
document,Update the documentation,task,plan,after,10,4,0,servers
test,Test with the departments,task,test,after,11,4,0,servers
closed,Change closed,milestone,test,after,15,0,,test
'@ | ConvertFrom-Csv | ConvertTo-UDGanttData -DependsOn { (-split $_.After) -ne '' } -Start { $today.AddDays($_.Day) } -End {
    if ($_.Kind -ne 'milestone') { $today.AddDays([int]$_.Day + $_.Days - 1) }
}
#endregion

#region Migration data
# the functions that change the plan are in a file of their own; each handler loads it
$migrationFile = Join-Path $PSScriptRoot 'Edit-MigrationPlan.ps1'
# Week and Days: the first week from the current one, and the length in days; 0 is a milestone. After: what has to end before
$migrationSeed = @'
Id,Title,Kind,Type,Parent,Week,Days,Progress,Owner,After,About
prepare,Preparation,summary,,,-5,47,,Kim Vogt,,"Everything is known and ordered before anybody touches a server."
inventory,List servers and shares,task,plan,prepare,-5,12,100,Kim Vogt,,"What moves, how large it is and who uses it."
sizing,Size the new cluster,task,plan,prepare,-3,12,100,Alex Roth,inventory,"Enough cores, memory and storage for the next five years."
order,Order the hardware,task,plan,prepare,-1,19,60,Alex Roth,sizing,"Hosts and storage come from one supplier. The cluster waits for them."
build,Build,summary,,,2,47,,Sam Lind,,"The new cluster runs beside the old one, so nobody notices anything yet."
cluster,Set up the cluster,task,work,build,2,19,0,Sam Lind,order,"Four hosts, shared storage and two separate networks."
backup,Connect backup and monitoring,task,work,build,3,19,0,Noa Berg,,"No server moves before its backup and its alarms work."
failover,Failover test,task,test,build,6,19,0,Sam Lind,cluster backup,"One host is switched off on purpose. All machines have to go on running."
move,Migration,summary,,,9,36,,Noa Berg,,"One department follows the other, the most important ones last."
files,Move the file servers,task,work,move,9,26,0,Sam Lind,failover,"The shares are copied in the evening. Users keep their drive letters."
sql,Move the databases,task,work,move,10,26,0,Alex Roth,failover,"Each database stops for ten minutes, at a time its department chose."
live,Everything runs on the new cluster,milestone,test,move,14,0,0,Kim Vogt,files sql,"The old cluster stays for two weeks as a way back."
'@ | ConvertFrom-Csv
# what an issue tracker would send: an estimate in working days and no dates. Phase is the id of the phase the app suggests:
# one of the first two, so the new task is in sight without scrolling
$issues = @'
Id,Title,Label,Days,Phase,Owner
#214,Check the licences,roadmap,5,prepare,Kim Vogt
#219,Train the service desk,roadmap,3,prepare,Alex Roth
#226,Open the firewall for the backup,roadmap,10,build,Noa Berg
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
    $text = $projectTexts[$id]
    [ordered]@{
        About  = $text ? $text.About : $null
        Goal   = $_.Goal
        Owner  = $_.Owner
        Budget = '{0:N0} EUR' -f $_.Budget
        Steps  = @($initiatives | Where-Object Parent -EQ $id | Select-Object Title, Owner, @{ n = 'Done'; e = { "$($_.Progress) %" } })
        # this initiative has a plan of its own, on another page of the app
        Plan   = $id -eq 'platform' ? @{ text = 'Open the migration plan'; action = 'migration' } : $null
    }
}
#endregion

New-UDApp -Title 'Gantt charts for PowerShell Universal' -Pages @(
    New-UDPage -Name 'Change' -Url '/change' -Content {
        New-UDTypography -Variant body2 -Style $introStyle -Text 'A change on one page: what comes before it, what waits for what, and where it stands today.'
        New-UDGantt -Locale en-GB -Id 'change' -Tasks $changeTasks -Types $planTypes -Columns @{ title = @{ width = 250 } } -Views Plan -Scale Day -NoPanel
    }
    New-UDPage -Name 'Migration' -Url '/migration' -Content {
        New-UDTypography -Variant body2 -Style $introStyle -Text ('Drag a bar to move it, or double-click a task to edit it. "Show details", beside the chart or below it on a phone, ' +
            'opens the details of the selected task. Changes are kept for your session only.')
        . $migrationFile
        if ($null -eq $Session:GanttMigration) {
            $plan = @{ Tasks = [ordered]@{}; Links = [ordered]@{} }
            foreach ($row in $migrationSeed) {
                $start = $monday.AddDays(7 * [int]$row.Week)
                $plan.Tasks[$row.Id] = [pscustomobject]@{
                    Id = $row.Id; Title = $row.Title; Kind = $row.Kind; Type = $row.Type; Parent = $row.Parent; Start = $start
                    End = $row.Kind -eq 'milestone' ? $null : $start.AddDays([int]$row.Days - 1); Progress = $row.Kind -eq 'summary' ? $null : [int]$row.Progress; Owner = $row.Owner; About = $row.About; Order = $plan.Tasks.Count
                }
                foreach ($source in (-split $row.After) -ne '') {
                    $plan.Links["$source-$($row.Id)"] = [pscustomobject]@{ Id = "$source-$($row.Id)"; Source = $source; Target = $row.Id; Type = 'FinishToStart' }
                }
            }
            $Session:GanttMigration = $plan
        }
        $chart = @{
            Id = 'migration'; Tasks = ConvertTo-MigrationTask -Plan $Session:GanttMigration; Links = @($Session:GanttMigration.Links.Values)
            Types = $planTypes; Columns = [ordered]@{ title = @{ width = 240 }; owner = @{ label = 'Owner'; width = 90 }; progress = @{ width = 110 } }; ColumnMenu = $true; PanelCollapsed = $true; Height = '560px'
            Markers = @{ $monday.AddDays(18).ToString('yyyy-MM-dd') = 'Change freeze' }
            Search = $true; TypeFilter = $true; Export = 'Xlsx', 'Csv', 'Json'; ExportFileName = 'migration'
        }
        New-UDGantt -Locale en-GB @chart -OnChange {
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
            # an issue whose task is gone can be added again
            Sync-UDElement -Id 'migration-issues'
        } -OnLinkChange {
            $ErrorActionPreference = 'Stop'
            . $migrationFile
            Set-MigrationLink -Plan $Session:GanttMigration -Data $EventData
        } -OnAction {
            # the button of a task that came from an issue. Only the id is taken from the browser
            $ErrorActionPreference = 'Stop'
            . $textFile
            $task = $Session:GanttMigration.Tasks[[string]$EventData.task.id]
            $issue = $issues | Where-Object { $task -and $_.Id -eq $task.Issue }
            if (-not $issue) { throw 'That issue is gone.' }
            Show-DemoText -Title "$($issue.Id): $($issue.Title)" -Text ([ordered]@{ Estimate = "$($issue.Days) working days"; Issue = $issueTexts[$issue.Id].Text })
        }
        New-UDElement -Tag div -Attributes @{ style = @{ marginTop = '16px' } } -Content {
            New-UDTypography -Variant h6 -Text 'New issues for the plan'
            New-UDTypography -Variant body2 -Style $introStyle -Text ('Issues from a tracker such as GitLab or GitHub that somebody marked with the label "roadmap". ' +
                'They have an estimate, but no dates yet. "Add" puts one into the plan above, where you can change its dates.')
            New-UDDynamic -Id 'migration-issues' -Content {
                . $migrationFile
                New-UDTable -Id 'issues' -Dense -Data @(Get-MigrationIssue -Plan $Session:GanttMigration -Issues $issues) -Columns @(
                    New-UDTableColumn -Property Id -Title 'Issue'
                    New-UDTableColumn -Property Title -Title 'Title'
                    New-UDTableColumn -Property Label -Title 'Label'
                    New-UDTableColumn -Property Estimate -Title 'Estimate'
                    New-UDTableColumn -Property Planned -Title 'Plan' -Render {
                        $issue = $EventData
                        if ($issue.Planned) { New-UDTypography -Variant body2 -Text 'In the plan' }
                        else {
                            New-UDButton -Id "add-$($issue.Id -replace '\D')" -Text 'Add' -Size small -Variant outlined -OnClick {
                                $ErrorActionPreference = 'Stop'
                                . $migrationFile
                                # the plan can have changed since the table was drawn
                                $row = Get-MigrationIssue -Plan $Session:GanttMigration -Issues ($issues | Where-Object Id -EQ $issue.Id)
                                Show-UDModal -Header { New-UDTypography -Variant h6 -Text 'Add to the plan?' } -Content {
                                    foreach ($name in 'Title', 'Phase', 'Owner') { New-UDTypography -Variant body2 -Text "${name}: $($row.$name)" }
                                    New-UDTypography -Variant body2 -Style $introStyle -Text "Suggested dates: $($row.Dates) ($($row.Estimate), as estimated)"
                                    New-UDTypography -Variant body2 -Text 'The dates are only a suggestion. To change them, drag the bar in the plan or double-click it.'
                                } -Footer {
                                    New-UDButton -Text 'Cancel' -Variant text -OnClick { Hide-UDModal }
                                    New-UDButton -Text 'Add to the plan' -OnClick {
                                        $ErrorActionPreference = 'Stop'
                                        try {
                                            . $migrationFile
                                            $added = Add-MigrationIssue -Plan $Session:GanttMigration -Issue ($issues | Where-Object Id -EQ $issue.Id) -About $issueTexts[$issue.Id].About
                                            Send-MigrationPlan -Plan $Session:GanttMigration
                                            Sync-UDElement -Id 'migration-issues'
                                            Hide-UDModal
                                            Show-UDToast -Message """$($added.Title)"" is in the plan now. Phase: $($added.Phase)."
                                        }
                                        catch { Show-UDToast -Message $_.Exception.Message }
                                    }
                                }
                            }
                        }
                    }
                )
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
        New-UDGantt -Locale en-GB @chart -LoadChildren {
            $ErrorActionPreference = 'Stop'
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
            $ErrorActionPreference = 'Stop'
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
        New-UDTypography -Variant body2 -Style $introStyle -Text 'The initiatives of a year. Click one for its goal and steps, or switch to the plan for the steps on the chart.'
        $chart = @{
            Id = 'roadmap'; Tasks = $roadmapTasks; Views = 'Roadmap', 'Plan'; Types = [ordered]@{ security = 'Security'; platform = 'Platform'; service = 'Service' }
            Columns = [ordered]@{ title = @{ width = 260 }; owner = 'Owner'; budget = @{ label = 'Budget'; align = 'end'; format = 'currency:EUR' }; progress = @{} }
            Markers = @{ $quarter.AddMonths(3).ToString('yyyy-MM-dd') = 'Budget decided' }; Search = $true; TypeFilter = $true; Export = 'Xlsx', 'Json'; ExportFileName = 'roadmap'; Actions = [ordered]@{ project = 'Show project' }
        }
        New-UDGantt -Locale en-GB @chart -OnAction {
            $ErrorActionPreference = 'Stop'
            if ($EventData.action -eq 'migration') { Invoke-UDRedirect -Url '/migration'; return }
            . $textFile
            # only the id is taken from the browser; a step shows the project it belongs to
            $step = $initiatives | Where-Object Id -EQ $EventData.task.id
            if (-not $step) { throw 'That project is gone.' }
            $project = $step.Parent ? ($initiatives | Where-Object Id -EQ $step.Parent) : $step
            $text = [ordered]@{}
            if ($step.Parent) { $text['This step'] = "$($step.Title). $($step.Goal)" }
            foreach ($name in $projectTexts[$project.Id].Keys) { $text[$name] = $projectTexts[$project.Id][$name] }
            Show-DemoText -Title $project.Title -Text $text
        }
    }
)
