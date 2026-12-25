#Requires -Version 7.4
# Pester tests for PowerShellUniversal.Component.Gantt.Demo outside PSU: its manifest, its build and its
# pages, drawn with the real New-UDGantt and stubs for the PSU commands the app uses.
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSAvoidGlobalVars', '', Justification = 'The stubs record what the app sends')]
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSReviewUnusedParameter', '', Justification = 'The stubs take the parameters of the PSU commands')]
param()

BeforeAll {
    . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
    $script:repo = Resolve-Path (Join-Path $PSScriptRoot '..' '..')
    $script:demo = Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.Gantt.Demo'
    $script:gantt = Import-Module (Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.Gantt' 'PowerShellUniversal.Component.Gantt.psm1') -Force -PassThru
    & $script:gantt { $Script:AssetId = 'asset-under-test' }
}

Describe 'Gantt demo module' {
    It 'requires a Gantt module that exists, and its files parse' {
        # read as data: Test-ModuleManifest would need the Gantt module installed (RequiredModules)
        $manifest = Import-PowerShellDataFile -LiteralPath (Join-Path $script:demo 'PowerShellUniversal.Component.Gantt.Demo.psd1')
        $manifest.FunctionsToExport | Should -Be 'New-UDGanttShowcase'
        # the minimum version the demo asks for must exist: raise it when the showcase uses a new feature
        $module = Import-PowerShellDataFile -LiteralPath (Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.Gantt' 'PowerShellUniversal.Component.Gantt.psd1')
        $required = $manifest.RequiredModules | Where-Object ModuleName -EQ 'PowerShellUniversal.Component.Gantt'
        [version]$required.ModuleVersion | Should -BeLessOrEqual ([version]$module.ModuleVersion)
        foreach ($file in 'Showcase.ps1', 'Edit-MigrationPlan.ps1', 'Show-DemoText.ps1') {
            $errors = $null
            [System.Management.Automation.Language.Parser]::ParseFile((Join-Path $script:demo 'Apps' $file), [ref]$null, [ref]$errors) | Out-Null
            $errors | Should -BeNullOrEmpty -Because $file
        }
    }
    It 'is built with its files and links that work outside the repository' {
        $built = & (Join-Path $script:repo 'build' 'Build-Module.ps1') -Module 'PowerShellUniversal.Component.Gantt.Demo' -OutputPath (Join-Path $TestDrive 'out')
        Get-Content -LiteralPath (Join-Path $built.FullName 'README.md') -Raw | Should -Match '\]\(https://github\.com/[^)]+/blob/HEAD/modules/PowerShellUniversal\.Component\.Gantt\.Demo/Apps/Showcase\.ps1\)'
        foreach ($file in 'Showcase.ps1', 'Edit-MigrationPlan.ps1', 'Show-DemoText.ps1') { Join-Path $built.FullName 'Apps' $file | Should -Exist }
    }

    Context 'Pages' {
        BeforeAll {
            # what PSU provides: $Session; the stubs draw nothing, New-UDGantt is the real one
            if (-not (Get-PSDrive -Name Session -ErrorAction Ignore)) { New-PSDrive -Name Session -PSProvider Variable -Root '' -Scope Global | Out-Null }
            function global:New-UDApp { param($Title, $Pages) @{ Title = $Title; Pages = @($Pages) } }
            function global:New-UDPage { param($Name, $Url, $Content) @{ Name = $Name; Url = $Url; Content = $Content } }
            function global:New-UDTypography { param($Text) $Text }
            function global:New-UDElement { param($Content) & $Content }
            function global:Show-UDModal { param($Header, $Content) $global:GanttDemoWindow = @(& $Header) + @(& $Content) }
            function global:Invoke-UDRedirect { param($Url) $global:GanttDemoWindow = $Url }
            foreach ($name in 'Show-UDToast', 'Invoke-UDJavaScript', 'New-UDButton', 'New-UDTableColumn', 'New-UDDynamic', 'Sync-UDElement') { Set-Item -Path "function:global:$name" -Value { } }
            function global:New-UDTable { param($Id, $Data) @{ Table = $Id; Data = $Data } }
            & $script:gantt { function script:Set-UDElement { param($Id, $Properties) $global:GanttDemoSent = @{ Id = $Id; Properties = $Properties } } }
            $script:app = . (Join-Path $script:demo 'Apps' 'Showcase.ps1')
            $script:charts = @{}
            foreach ($page in $script:app.Pages) {
                # dot-sourced: the stub $Session keeps the plan in this scope, where the tests read it
                $script:charts[$page.Name] = . $page.Content | Where-Object { $_ -is [hashtable] -and $_.type -eq 'ud-gantt' }
            }
            $script:plan = $Session:GanttMigration
            function script:Invoke-Handler($Chart, [string]$Name, [hashtable]$Data) {
                $global:EventData = [pscustomobject]$Data
                . $Chart[$Name].ScriptBlock
            }
            # one entry of $EventData.changes, with the values a task has now
            function script:Change([string]$Id, [hashtable]$With = @{}) {
                $task = $script:plan.Tasks[$Id]
                $siblings = @($script:plan.Tasks.Values | Where-Object Parent -EQ $task.Parent | Sort-Object Order)
                $now = @{
                    id = $Id; title = $task.Title; type = $task.Type; kind = $task.Kind; parent = $task.Parent; progress = $task.Progress; index = $siblings.IndexOf($task)
                    start = $task.Start.ToString('yyyy-MM-dd'); end = $task.End ? $task.End.ToString('yyyy-MM-dd') : $null
                }
                foreach ($key in $With.Keys) { $now[$key] = $With[$key] }
                [pscustomobject]$now
            }
        }
        AfterAll {
            foreach ($name in 'New-UDApp', 'New-UDPage', 'Show-UDToast', 'New-UDTypography', 'New-UDElement', 'New-UDButton', 'New-UDTableColumn', 'New-UDTable', 'New-UDDynamic', 'Sync-UDElement', 'Show-UDModal', 'Invoke-UDRedirect', 'Invoke-UDJavaScript') { Remove-Item -Path "function:$name" -ErrorAction Ignore }
            & $script:gantt { Remove-Item -Path 'function:Set-UDElement' -ErrorAction Ignore }
            Remove-Variable -Scope Global -Name GanttDemoSent, GanttDemoWindow, EventData -ErrorAction Ignore
            Remove-PSDrive -Name Session -ErrorAction Ignore
        }

        It 'draws one chart per page, with parents, links and types that exist' {
            $script:app.Pages.Name | Should -Be 'Change', 'Migration', 'Rollout', 'Roadmap'
            foreach ($name in $script:charts.Keys) {
                $chart = $script:charts[$name]
                $chart | Should -HaveCount 1
                $ids = @($chart.tasks.id)
                $ids | Should -Not -BeNullOrEmpty
                @($chart.tasks.parent | Where-Object { $_ -and $_ -notin $ids }) | Should -BeNullOrEmpty -Because $name
                @($chart.links | Where-Object { $_.source -notin $ids -or $_.target -notin $ids }) | Should -BeNullOrEmpty -Because $name
                @($chart.tasks.type | Where-Object { $_ -and $_ -notin $chart.types.name }) | Should -BeNullOrEmpty -Because $name
                @($chart.types | Where-Object { $_.label -ceq $_.name }).name | Should -BeNullOrEmpty -Because 'the reader sees the label'
            }
        }
        It 'plans without a broken dependency on a <day>, and nothing has progress before it began' -ForEach @(
            0..6 | ForEach-Object { $date = [datetime]::new(2027, 3, 1).AddDays($_); @{ day = $date.DayOfWeek; date = $date } }
        ) {
            $now = $date.AddHours(10)
            function global:Get-Date { $now }
            $kept = $Session:GanttMigration
            try {
                $Session:GanttMigration = $null
                $app = . (Join-Path $script:demo 'Apps' 'Showcase.ps1')
                foreach ($page in $app.Pages | Where-Object Name -In 'Change', 'Migration') {
                    $chart = . $page.Content | Where-Object { $_ -is [hashtable] -and $_.type -eq 'ud-gantt' }
                    $tasks = @{}
                    foreach ($task in $chart.tasks) { $tasks[$task.id] = $task }
                    $links = @($chart.links | Where-Object { $_ }) + @(foreach ($task in $chart.tasks) { foreach ($id in $task.dependsOn) { @{ source = $id; target = $task.id } } })
                    $links | Should -Not -BeNullOrEmpty
                    foreach ($link in $links) {
                        $source = $tasks[$link.source]; $target = $tasks[$link.target]
                        $ends = [datetime]($source.end ?? $source.start)
                        # a milestone stands at the end of its day
                        if ($target.kind -eq 'milestone') { [datetime]$target.start | Should -BeGreaterOrEqual $ends -Because $target.title }
                        else { [datetime]$target.start | Should -BeGreaterThan $ends -Because $target.title }
                    }
                    @($chart.tasks | Where-Object { $_.progress -gt 0 -and [datetime]$_.start -gt $date }).title | Should -BeNullOrEmpty
                    @($chart.tasks | Where-Object { $_.kind -eq 'task' -and [datetime]$_.end -lt $date -and $_.progress -lt 100 }).title | Should -BeNullOrEmpty -Because 'what has ended is done'
                    foreach ($phase in $chart.tasks | Where-Object kind -EQ 'summary') {
                        $below = $chart.tasks | Where-Object parent -EQ $phase.id
                        ($below.start | Sort-Object | Select-Object -First 1) | Should -Be $phase.start -Because $phase.title
                        (($below | ForEach-Object { $_.end ?? $_.start }) | Sort-Object | Select-Object -Last 1) | Should -Be $phase.end -Because $phase.title
                    }
                }
            }
            finally {
                Remove-Item -Path 'function:Get-Date'
                $Session:GanttMigration = $kept
            }
        }
        It 'is the app the module function returns' {
            $module = Import-Module (Join-Path $script:demo 'PowerShellUniversal.Component.Gantt.Demo.psm1') -Force -PassThru
            try { (New-UDGanttShowcase).Title | Should -Be 'Gantt charts for PowerShell Universal' } finally { Remove-Module $module }
        }
        It 'loads the sites of a ring, and a table of devices for a site' {
            $chart = $script:charts.Rollout
            $sites = Invoke-Handler $chart 'loadChildren' @{ id = 'ring1' }
            $sites.title | Should -Be 'Headquarters', 'Harbour office'
            Invoke-Handler $chart 'loadChildren' @{ id = 'nothing' } | Should -BeNullOrEmpty
            (Invoke-Handler $chart 'detailContent' @{ id = 'ring1-1'; type = 'site'; progress = 40 }).Data.State | Should -Be 'Updated', 'Updated', 'Waiting', 'Waiting', 'Waiting'
            Invoke-Handler $chart 'detailContent' @{ id = 'ring1'; type = 'ring' } | Should -BeNullOrEmpty
        }
        It 'puts an issue into its phase once, and again after its task was deleted' {
            . (Join-Path $script:demo 'Apps' 'Edit-MigrationPlan.ps1')
            $issues | Should -HaveCount 3
            foreach ($issue in $issues) { $script:plan.Tasks[$issue.Phase].Kind | Should -Be 'summary' -Because $issue.Id }
            (Get-MigrationIssue -Plan $script:plan -Issues $issues).Planned | Should -Not -Contain $true
            $row = Add-MigrationIssue -Plan $script:plan -Issue $issues[2]
            $task = $script:plan.Tasks.Values | Where-Object Issue -EQ $issues[2].Id
            $task.Title, $task.Parent, $task.Owner, $task.Start, $task.End | Should -Be $issues[2].Title, 'build', 'Noa Berg', $row.Start, $row.End
            (Get-MigrationIssue -Plan $script:plan -Issues $issues | Where-Object Planned).Id | Should -Be $issues[2].Id
            { Add-MigrationIssue -Plan $script:plan -Issue $issues[2] } | Should -Throw 'That issue is in the plan already.'
            { Add-MigrationIssue -Plan $script:plan -Issue $null } | Should -Throw 'That issue is gone.'
            Invoke-Handler $script:charts.Migration 'onDelete' @{ id = $task.Id; changes = @() }
            (Get-MigrationIssue -Plan $script:plan -Issues $issues).Planned | Should -Not -Contain $true
        }
        It 'suggests working days from today or the start of the phase, and the phase grows with a longer task' {
            . (Join-Path $script:demo 'Apps' 'Edit-MigrationPlan.ps1')
            # a Saturday
            Mock Get-Date { [datetime]'2027-03-06 10:00' }
            $plan = @{ Links = [ordered]@{}; Tasks = [ordered]@{
                    now = [pscustomobject]@{ Id = 'now'; Title = 'Now'; Kind = 'summary'; Parent = ''; Start = [datetime]'2027-02-01'; End = [datetime]'2027-03-09'; Progress = $null; Order = 0 }
                    later = [pscustomobject]@{ Id = 'later'; Title = 'Later'; Kind = 'summary'; Parent = 'now'; Start = [datetime]'2027-04-07'; End = [datetime]'2027-04-30'; Progress = $null; Order = 0 }
                }
            }
            $new = foreach ($phase in 'now', 'later', 'gone') { [pscustomobject]@{ Id = "#$phase"; Title = $phase; Label = 'roadmap'; Days = '5'; Phase = $phase; Owner = 'Kim' } }
            $rows = foreach ($issue in $new) { Add-MigrationIssue -Plan $plan -Issue $issue }
            $rows.Dates | Should -Be '8 Mar 2027 - 12 Mar 2027', '7 Apr 2027 - 13 Apr 2027', '8 Mar 2027 - 12 Mar 2027'
            $rows.Phase | Should -Be 'Now', 'Later', 'None'
            $plan.Tasks['now'].End, $plan.Tasks['later'].End | Should -Be ([datetime]'2027-04-13'), ([datetime]'2027-04-30')
            Mock Get-Date { [datetime]'2027-03-03 10:00' }
            (Get-MigrationIssue -Plan $plan -Issues $new[0]).Dates | Should -Be '3 Mar 2027 - 9 Mar 2027'
        }
        It 'shows what an initiative is about, for its steps too, and refuses one it does not know' {
            $roadmap = $script:charts.Roadmap
            foreach ($task in $roadmap.tasks) {
                Invoke-Handler $roadmap 'onAction' @{ action = 'project'; task = [pscustomobject]@{ id = $task.id; title = 'forged' } }
                $project = $task.parent ? ($roadmap.tasks | Where-Object id -EQ $task.parent) : $task
                $global:GanttDemoWindow[0] | Should -Be $project.title
                $global:GanttDemoWindow | Should -Contain $projectTexts[$project.id].Why -Because $task.title
                @($global:GanttDemoWindow | Where-Object { -not $_ }) | Should -BeNullOrEmpty -Because $task.title
            }
            { Invoke-Handler $roadmap 'onAction' @{ action = 'project'; task = [pscustomobject]@{ id = 'nothing' } } } | Should -Throw 'That project is gone.'
            Invoke-Handler $roadmap 'onAction' @{ action = 'migration'; task = [pscustomobject]@{ id = 'platform' } }
            $global:GanttDemoWindow | Should -Be '/migration'
        }
        It 'shows the text of an issue from its task, and refuses a task that came from none' {
            . (Join-Path $script:demo 'Apps' 'Edit-MigrationPlan.ps1')
            foreach ($issue in $issues) { $issueTexts[$issue.Id].Text | Should -Not -BeNullOrEmpty -Because $issue.Id }
            $null = Add-MigrationIssue -Plan $script:plan -Issue $issues[0] -About $issueTexts[$issues[0].Id].About
            $task = $script:plan.Tasks.Values | Where-Object Issue -EQ $issues[0].Id
            $task.About | Should -Be $issueTexts[$issues[0].Id].About
            Invoke-Handler $script:charts.Migration 'onAction' @{ action = 'issue'; task = [pscustomobject]@{ id = $task.Id } }
            $global:GanttDemoWindow | Should -Contain $issueTexts[$issues[0].Id].Text
            Remove-MigrationTask -Plan $script:plan -Id $task.Id
            foreach ($id in $task.Id, 'order') { { Invoke-Handler $script:charts.Migration 'onAction' @{ action = 'issue'; task = [pscustomobject]@{ id = $id } } } | Should -Throw 'That issue is gone.' }
        }
        It 'saves a moved task and its place' {
            Invoke-Handler $script:charts.Migration 'onChange' @{ change = 'move'; id = 'cluster'; index = 1; changes = @(Change 'cluster' @{ start = '2027-01-04'; end = '2027-01-06'; index = 1 }) }
            $script:plan.Tasks['cluster'].Start | Should -Be ([datetime]'2027-01-04')
            # only a change of the order gives it another place
            @($script:plan.Tasks.Values | Where-Object Parent -EQ 'build' | Sort-Object Order).Id | Should -Be 'cluster', 'backup', 'failover'
            Invoke-Handler $script:charts.Migration 'onChange' @{ change = 'order'; id = 'cluster'; index = 1; changes = @(Change 'cluster' @{ index = 1 }) }
            @($script:plan.Tasks.Values | Where-Object Parent -EQ 'build' | Sort-Object Order).Id | Should -Be 'backup', 'cluster', 'failover'
        }
        It 'refuses <why> and saves nothing of the change' -ForEach @(
            @{ why = 'a date that is none'; with = @{ start = 'soon' }; text = 'That is no date.' }
            @{ why = 'an end before the start'; with = @{ start = '2027-02-05'; end = '2027-02-01' }; text = 'The end lies before the start.' }
            @{ why = 'a task below itself'; with = @{ parent = 'cluster' }; text = 'A task cannot stand there.' }
            @{ why = 'an unknown parent'; with = @{ parent = 'nowhere' }; text = 'A task cannot stand there.' }
            @{ why = 'an unknown type'; with = @{ type = 'party' }; text = 'That type is unknown.' }
            @{ why = 'a title without text'; with = @{ title = ' ' }; text = 'A title has 1 to 100 characters.' }
            @{ why = 'a title of more than 100 characters'; with = @{ title = 'x' * 101 }; text = 'A title has 1 to 100 characters.' }
            @{ why = 'an unknown kind'; with = @{ kind = 'party' }; text = 'That kind is unknown.' }
            @{ why = 'a date too far away'; with = @{ end = '9999-12-31' }; text = 'That date is too far away.' }
            @{ why = 'a progress that is no number'; with = @{ progress = 'half' }; text = 'That is no number.' }
            @{ why = 'a progress of NaN'; with = @{ progress = 'NaN' }; text = 'That is no number.' }
            @{ why = 'an unknown task'; with = @{ id = 'nowhere' }; text = 'That task is gone.' }
        ) {
            $before = $script:plan.Tasks['backup'].Title
            { Invoke-Handler $script:charts.Migration 'onChange' @{ changes = @((Change 'backup' @{ title = 'Changed' }), (Change 'cluster' $with)) } } | Should -Throw $text -Because 'PSU shows the text to the reader'
            $script:plan.Tasks['backup'].Title | Should -Be $before
        }
        It 'refuses a place it cannot give, and too many changes' {
            $migration = $script:charts.Migration
            { Invoke-Handler $migration 'onChange' @{ change = 'order'; id = 'nowhere'; index = 0; changes = @() } } | Should -Throw 'That task is gone.'
            { Invoke-Handler $migration 'onChange' @{ change = 'order'; id = 'cluster'; index = 'first'; changes = @() } } | Should -Throw 'That is no number.'
            # more than a whole number can hold: the last place
            Invoke-Handler $migration 'onChange' @{ change = 'order'; id = 'cluster'; index = '1e400'; changes = @() }
            $script:plan.Tasks['cluster'].Order | Should -Be 2
            Invoke-Handler $migration 'onChange' @{ change = 'order'; id = 'cluster'; index = 1; changes = @() }
            { Invoke-Handler $migration 'onChange' @{ changes = @(1..101 | ForEach-Object { Change 'cluster' }) } } | Should -Throw 'Too many changes at once.'
        }
        It 'adds a task beside another one, copies one, and sends the plan back' {
            Invoke-Handler $script:charts.Migration 'onCreate' @{ title = 'New'; kind = 'milestone'; start = '2027-01-04'; end = $null; parent = 'build'; target = 'backup'; place = 'after' }
            Invoke-Handler $script:charts.Migration 'onCreate' @{ title = 'Copy'; start = '2027-01-04'; end = '2027-01-05'; parent = 'build'; target = 'backup'; place = 'before'; copyOf = 'failover' }
            $titles = @($script:plan.Tasks.Values | Where-Object Parent -EQ 'build' | Sort-Object Order).Title
            $titles[0..2] | Should -Be 'Copy', 'Connect backup and monitoring', 'New'
            $new = $script:plan.Tasks.Values | Where-Object Title -EQ 'New'
            $new.Kind, $new.End | Should -Be 'milestone', $null
            ($script:plan.Tasks.Values | Where-Object Title -EQ 'Copy').Type | Should -Be 'test'
            $global:GanttDemoSent.Id | Should -Be 'migration'
            $global:GanttDemoSent.Properties.tasks | Should -HaveCount $script:plan.Tasks.Count
        }
        It 'copies a phase with its tasks and the dependencies between them, a week later' {
            $tasks = $script:plan.Tasks; $links = $script:plan.Links
            $script:plan.Tasks = [ordered]@{}; $script:plan.Links = [ordered]@{}
            foreach ($id in $tasks.Keys) { $script:plan.Tasks[$id] = $tasks[$id].PSObject.Copy() }
            foreach ($id in $links.Keys) { $script:plan.Links[$id] = $links[$id] }
            try {
                $phase = $tasks['build']
                $old = @($tasks.Values | Where-Object Parent -EQ 'build' | Sort-Object Order)
                # into itself: the copy is no part of what is copied
                Invoke-Handler $script:charts.Migration 'onCreate' @{ title = 'Build again'; start = $phase.Start.AddDays(7).ToString('yyyy-MM-dd'); end = $phase.End.AddDays(7).ToString('yyyy-MM-dd'); parent = 'build'; target = 'build'; place = 'child'; copyOf = 'build' }
                $copy = $script:plan.Tasks.Values | Where-Object Title -EQ 'Build again'
                $new = @($script:plan.Tasks.Values | Where-Object Parent -EQ $copy.Id | Sort-Object Order)
                $new.Title | Should -Be $old.Title
                $new.Start | Should -Be $old.Start.AddDays(7)
                $inside = { param($Links, $Ids) @($Links.Values | Where-Object { $_.Source -in $Ids -and $_.Target -in $Ids }).Count }
                & $inside $script:plan.Links $new.Id | Should -Be (& $inside $links $old.Id)
                & $inside $links $old.Id | Should -BeGreaterThan 0
                $script:plan.Tasks.Count | Should -Be ($tasks.Count + 1 + $old.Count)
            } finally { $script:plan.Tasks = $tasks; $script:plan.Links = $links }
        }
        It 'stops at an error in every script that changes the plan' {
            # without it PSU would report a change as saved that was not
            foreach ($name in 'onChange', 'onCreate', 'onDelete', 'onLinkChange') {
                $script:charts.Migration[$name].ScriptBlock.ToString().Trim() | Should -Match '^\$ErrorActionPreference = .Stop.' -Because $name
            }
        }
        It 'keeps at most 100 tasks' {
            $saved = $script:plan.Tasks
            try {
                $script:plan.Tasks = [ordered]@{}
                foreach ($n in 1..100) { $script:plan.Tasks["$n"] = $saved['cluster'] }
                { Invoke-Handler $script:charts.Migration 'onCreate' @{ title = 'New'; start = '2027-01-04' } } | Should -Throw '*at most 100*'
            } finally { $script:plan.Tasks = $saved }
        }
        It 'refuses a new task with an id it does not know, and a dependency without a usable id' {
            $tasks = $script:plan.Tasks.Count; $links = $script:plan.Links.Count
            foreach ($key in 'copyOf', 'target', 'parent') {
                { Invoke-Handler $script:charts.Migration 'onCreate' @{ title = 'New'; kind = 'task'; start = '2027-01-04'; $key = 'nowhere' } } | Should -Throw 'That task is gone.'
            }
            foreach ($id in '', ('x' * 201)) {
                { Invoke-Handler $script:charts.Migration 'onLinkChange' @{ change = 'add'; id = $id; source = 'order'; target = 'cluster'; type = 'FinishToStart' } } | Should -Throw 'That dependency is unknown.'
            }
            $script:plan.Tasks.Count | Should -Be $tasks -Because 'nothing is stored'
            $script:plan.Links.Count | Should -Be $links
        }
        It 'throws fixed texts' {
            # they are for the reader; the demo's own number is no data
            Get-ChildItem -Path (Join-Path $script:demo 'Apps') | Select-String -Pattern '\bthrow [^''w]' | Where-Object Line -NotMatch 'throw "The demo keeps at most \$MaxTasks tasks' | Should -BeNullOrEmpty
        }
        It 'adds, refuses and deletes a dependency' {
            $chart = $script:charts.Migration
            Invoke-Handler $chart 'onLinkChange' @{ change = 'add'; id = 'n'; source = 'order'; target = 'files'; type = 'StartToStart' }
            $script:plan.Links['n'].Type | Should -Be 'StartToStart'
            { Invoke-Handler $chart 'onLinkChange' @{ change = 'add'; id = 'n'; source = 'cluster'; target = 'files'; type = 'StartToStart' } } | Should -Throw 'That dependency is there already.'
            $kept = $script:plan.Links
            try {
                $script:plan.Links = [ordered]@{}
                foreach ($n in 1..300) { $script:plan.Links["$n"] = $kept['n'] }
                { Invoke-Handler $chart 'onLinkChange' @{ change = 'add'; id = 'm'; source = 'order'; target = 'files'; type = 'StartToStart' } } | Should -Throw 'The demo keeps no more dependencies.'
            } finally { $script:plan.Links = $kept }
            foreach ($ends in @('order', 'nowhere'), @('nowhere', 'order'), @('order', 'order')) {
                { Invoke-Handler $chart 'onLinkChange' @{ change = 'add'; id = 'm'; source = $ends[0]; target = $ends[1]; type = 'StartToStart' } } | Should -Throw 'That task is gone.'
            }
            { Invoke-Handler $chart 'onLinkChange' @{ change = 'add'; id = 'm'; source = 'order'; target = 'files'; type = 'Later' } } | Should -Throw 'That dependency is unknown.'
            Invoke-Handler $chart 'onLinkChange' @{ change = 'delete'; id = 'n' }
            $script:plan.Links.Contains('n') | Should -BeFalse
        }
        It 'deletes a branch with its links' {
            Invoke-Handler $script:charts.Migration 'onDelete' @{ id = 'move' }
            foreach ($id in 'move', 'files', 'live') { $script:plan.Tasks.Contains($id) | Should -BeFalse -Because $id }
            @($script:plan.Links.Values | Where-Object { $_.Source -notin $script:plan.Tasks.Keys -or $_.Target -notin $script:plan.Tasks.Keys }) | Should -BeNullOrEmpty
        }
    }
}
