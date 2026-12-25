#Requires -Version 7.4
# Pester tests for PowerShellUniversal.Component.Gantt.Demo outside PSU: its manifest, its build and its
# pages. What the scripts of the Migration page store: GanttDemoPlan.Tests.ps1.
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSAvoidGlobalVars', '', Justification = 'The stubs record what the app sends')]
param()

Describe 'Gantt demo module' {
    BeforeAll { . (Join-Path $PSScriptRoot 'GanttDemoPages.ps1') }
    AfterAll { Clear-GanttDemoPage }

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
}
