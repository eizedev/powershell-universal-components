#Requires -Version 7.4
# Pester tests for the scripts of the Migration page of PowerShellUniversal.Component.Gantt.Demo: what they store and refuse.
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSAvoidGlobalVars', '', Justification = 'The stubs record what the app sends')]
param()

Describe 'Gantt demo module: the plan to edit' {
    BeforeAll { . (Join-Path $PSScriptRoot 'GanttDemoPages.ps1') }
    AfterAll { Clear-GanttDemoPage }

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
    It 'stops at an error in every script of an event' {
        # without it PSU would report a change as saved that was not
        $file = [System.Management.Automation.Language.Parser]::ParseFile((Join-Path $script:demo 'Apps' 'Showcase.ps1'), [ref]$null, [ref]$null)
        $blocks = foreach ($command in $file.FindAll({ $args[0] -is [System.Management.Automation.Language.CommandAst] }, $true)) {
            for ($i = 1; $i -lt $command.CommandElements.Count; $i++) {
                if ($command.CommandElements[$i - 1].ParameterName -match '^(On[A-Z]|Load|DetailContent)') { $command.CommandElements[$i].ScriptBlock.EndBlock }
            }
        }
        # one that only closes a window needs none
        $blocks = @($blocks | Where-Object { $_.Statements.Count -gt 1 })
        $blocks.Count | Should -BeGreaterOrEqual 10
        foreach ($block in $blocks) { $block.Statements[0].Extent.Text | Should -Be '$ErrorActionPreference = ''Stop''' -Because "line $($block.Extent.StartLineNumber)" }
    }
    It 'refuses a new task with <why>' -ForEach @(
        @{ why = 'a title without text'; with = @{ title = ' ' }; text = 'A title has 1 to 100 characters.' }
        @{ why = 'a title of more than 100 characters'; with = @{ title = 'x' * 101 }; text = 'A title has 1 to 100 characters.' }
        @{ why = 'an end before the start'; with = @{ end = '2027-01-03' }; text = 'The end lies before the start.' }
        @{ why = 'an unknown kind'; with = @{ kind = 'party' }; text = 'That kind is unknown.' }
    ) {
        $count = $script:plan.Tasks.Count
        $data = @{ title = 'New'; kind = 'task'; start = '2027-01-04' }
        foreach ($key in $with.Keys) { $data[$key] = $with[$key] }
        { Invoke-Handler $script:charts.Migration 'onCreate' $data } | Should -Throw $text
        $script:plan.Tasks.Count | Should -Be $count
    }
    It 'copies no phase with too many dependencies, and a copy does not come from the issue' {
        $tasks = $script:plan.Tasks; $links = $script:plan.Links
        $script:plan.Tasks = [ordered]@{}; $script:plan.Links = [ordered]@{}
        foreach ($id in $tasks.Keys) { $script:plan.Tasks[$id] = $tasks[$id].PSObject.Copy() }
        try {
            $script:plan.Tasks['failover'] | Add-Member -NotePropertyName Issue -NotePropertyValue '#1' -Force
            Invoke-Handler $script:charts.Migration 'onCreate' @{ title = 'Build again'; start = '2027-01-04'; copyOf = 'build' }
            @($script:plan.Tasks.Values | Where-Object Issue -EQ '#1') | Should -HaveCount 1
            foreach ($n in 1..299) { $script:plan.Links["$n"] = [pscustomobject]@{ Id = "$n"; Source = 'cluster'; Target = 'failover'; Type = 'FinishToStart' } }
            $count = $script:plan.Tasks.Count
            { Invoke-Handler $script:charts.Migration 'onCreate' @{ title = 'Once more'; start = '2027-01-04'; copyOf = 'build' } } | Should -Throw 'The demo keeps no more dependencies.'
            $script:plan.Tasks.Count, $script:plan.Links.Count | Should -Be $count, 299
        } finally { $script:plan.Tasks = $tasks; $script:plan.Links = $links }
    }
    It 'keeps at most 100 tasks' {
        $saved = $script:plan.Tasks
        try {
            $script:plan.Tasks = [ordered]@{}
            foreach ($n in 1..100) { $script:plan.Tasks["$n"] = $saved['cluster'] }
            { Invoke-Handler $script:charts.Migration 'onCreate' @{ title = 'New'; start = '2027-01-04' } } | Should -Throw '*at most 100*'
            # a phase counts with its tasks
            $script:plan.Tasks = [ordered]@{}
            foreach ($id in $saved.Keys) { $script:plan.Tasks[$id] = $saved[$id] }
            for ($n = 1; $script:plan.Tasks.Count -lt 98; $n++) { $script:plan.Tasks["$n"] = $saved['cluster'].PSObject.Copy(); $script:plan.Tasks["$n"].Parent = $null }
            { Invoke-Handler $script:charts.Migration 'onCreate' @{ title = 'Build again'; start = '2027-01-04'; copyOf = 'build' } } | Should -Throw '*at most 100*'
            $script:plan.Tasks.Count | Should -Be 98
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
