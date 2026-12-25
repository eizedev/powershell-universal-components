#Requires -Version 7.4
# Pester tests for PowerShellUniversal.Component.EventCalendar.Demo outside PSU: its manifest, its build
# and its pages, drawn with the real New-UDEventCalendar and stubs for the PSU commands the app uses.
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSAvoidGlobalVars', '', Justification = 'The stubs record what the app sends')]
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSReviewUnusedParameter', '', Justification = 'The stubs take the parameters of the PSU commands')]
param()

BeforeAll {
    . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
    $script:repo = Resolve-Path (Join-Path $PSScriptRoot '..' '..')
    $script:demo = Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.EventCalendar.Demo'
    $script:calendar = Import-Module (Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.EventCalendar' 'PowerShellUniversal.Component.EventCalendar.psm1') -Force -PassThru
    & $script:calendar { $Script:AssetId = 'asset-under-test' }
}

Describe 'Demo module' {
    It 'exports New-UDEventCalendarShowcase, requires a calendar module that exists, and its app parses' {
        # read as data: Test-ModuleManifest would need the calendar module installed (RequiredModules)
        $manifest = Import-PowerShellDataFile -LiteralPath (Join-Path $script:demo 'PowerShellUniversal.Component.EventCalendar.Demo.psd1')
        $manifest.FunctionsToExport | Should -Contain 'New-UDEventCalendarShowcase'
        # the minimum version the demo asks for must exist: raise it when the showcase uses a new feature
        $module = Import-PowerShellDataFile -LiteralPath (Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.EventCalendar' 'PowerShellUniversal.Component.EventCalendar.psd1')
        $required = $manifest.RequiredModules | Where-Object ModuleName -EQ 'PowerShellUniversal.Component.EventCalendar'
        $required | Should -Not -BeNullOrEmpty
        [version]$required.ModuleVersion | Should -BeLessOrEqual ([version]$module.ModuleVersion)
        $errors = $null
        [System.Management.Automation.Language.Parser]::ParseFile((Join-Path $script:demo 'Apps' 'Showcase.ps1'), [ref]$null, [ref]$errors) | Out-Null
        $errors | Should -BeNullOrEmpty
    }
    It 'runs no script block of the app from an event handler' {
        # PSU runs the handlers of several readers at once; a script block in a variable of the app belongs to
        # one runspace, so its variables mix between them. A handler loads a file with a function instead.
        $ast = [System.Management.Automation.Language.Parser]::ParseFile((Join-Path $script:demo 'Apps' 'Showcase.ps1'), [ref]$null, [ref]$null)
        $blocks = $ast.FindAll({ $args[0] -is [System.Management.Automation.Language.AssignmentStatementAst] -and $args[0].Right.Expression -is [System.Management.Automation.Language.ScriptBlockExpressionAst] }, $true).Left.VariablePath.UserPath
        $calls = foreach ($command in $ast.FindAll({ $args[0] -is [System.Management.Automation.Language.CommandAst] }, $true)) {
            foreach ($parameter in $command.CommandElements | Where-Object { $_ -is [System.Management.Automation.Language.CommandParameterAst] -and $_.ParameterName -like 'On*' }) {
                $handler = $command.CommandElements[$command.CommandElements.IndexOf($parameter) + 1]
                $handler.FindAll({ $args[0] -is [System.Management.Automation.Language.CommandAst] -and $args[0].InvocationOperator -ne 'Unknown' }, $true) |
                    Where-Object { $_.CommandElements[0].VariablePath.UserPath -in $blocks }
            }
        }
        $calls.Extent.Text | Should -BeNullOrEmpty
    }
    It 'is built with links that work outside the repository' {
        $built = & (Join-Path $script:repo 'build' 'Build-Module.ps1') -Module 'PowerShellUniversal.Component.EventCalendar.Demo' -OutputPath (Join-Path $TestDrive 'out')
        $readme = Get-Content -LiteralPath (Join-Path $built.FullName 'README.md') -Raw
        $readme | Should -Match '\]\(https://github\.com/[^)]+/blob/HEAD/modules/PowerShellUniversal\.Component\.EventCalendar\.Demo/Apps/Showcase\.ps1\)'
        foreach ($file in 'Showcase.ps1', 'Read-RoomBooking.ps1') { Join-Path $built.FullName 'Apps' $file | Should -Exist }
    }

    Context 'Pages' {
        BeforeAll {
            # what PSU provides: $Session; the stubs draw nothing, New-UDEventCalendar is the real one
            if (-not (Get-PSDrive -Name Session -ErrorAction Ignore)) { New-PSDrive -Name Session -PSProvider Variable -Root '' -Scope Global | Out-Null }
            function global:New-UDApp { param($Title, $Pages) @{ Title = $Title; Pages = @($Pages) } }
            function global:New-UDPage { param($Name, $Url, $Content) @{ Name = $Name; Url = $Url; Content = $Content } }
            $global:EventCalendarDemoToasts = [System.Collections.Generic.List[string]]::new()
            function global:Show-UDToast { param($Message) $global:EventCalendarDemoToasts.Add($Message) }
            Set-Item -Path 'function:global:New-UDTypography' -Value { }
            $global:EventCalendarDemoModals = [System.Collections.Generic.List[object]]::new()
            function global:Show-UDModal { param($Header, $Content, $Footer) $global:EventCalendarDemoModals.Add((& $Header)) }
            function global:New-UDButton { param($Text, $OnClick) }
            # Set-UDEventCalendarData sends through PSU's Set-UDElement: record what it sends
            & $script:calendar { function script:Set-UDElement { param($Id, $Properties) $global:EventCalendarDemoSent = @{ Id = $Id; Properties = $Properties } } }

            $script:app = $app = . (Join-Path $script:demo 'Apps' 'Showcase.ps1')
            $script:pages = @{}
            foreach ($page in $app.Pages) {
                # dot-sourced: the stub $Session keeps the bookings in this scope, where the tests read them
                $script:pages[$page.Name] = . $page.Content | Where-Object { $_ -is [hashtable] -and $_.type -eq 'ud-eventcalendar' }
            }
        }
        AfterAll {
            foreach ($name in 'New-UDApp', 'New-UDPage', 'Show-UDToast', 'New-UDTypography', 'Show-UDModal', 'New-UDButton') { Remove-Item -Path "function:$name" -ErrorAction Ignore }
            & $script:calendar { Remove-Item -Path 'function:Set-UDElement' -ErrorAction Ignore }
            Remove-Variable -Scope Global -Name EventCalendarDemoToasts, EventCalendarDemoSent, EventCalendarDemoModals -ErrorAction Ignore
            Remove-PSDrive -Name Session -ErrorAction Ignore
        }

        It 'draws one calendar per page, with events on rows that exist' {
            $script:pages.Keys | Sort-Object | Should -Be 'Operations', 'Rooms', 'Team'
            foreach ($name in $script:pages.Keys) {
                $calendar = $script:pages[$name]
                $calendar | Should -HaveCount 1
                $calendar.events | Should -Not -BeNullOrEmpty
                $rows = @($calendar.resources | ForEach-Object id)
                foreach ($row in $calendar.events) { $row.resourceIds | Where-Object { $_ -notin $rows } | Should -BeNullOrEmpty -Because "$name, $($row.id)" }
                # every type has a label in -Types
                $types = @($calendar.types | ForEach-Object name)
                @($calendar.events.type | Sort-Object -Unique | Where-Object { $_ -notin $types }) | Should -BeNullOrEmpty -Because $name
            }
        }
        It 'is the app the module function returns' {
            $module = Import-Module (Join-Path $script:demo 'PowerShellUniversal.Component.EventCalendar.Demo.psm1') -Force -PassThru
            try {
                $app = New-UDEventCalendarShowcase
                $app.Title | Should -Be 'Event calendar for PowerShell Universal'
                $app.Pages.Name | Should -Be 'Operations', 'Team', 'Rooms'
            } finally { Remove-Module $module }
        }
        It 'builds the patch series from patch day and opens on the next patch window' {
            $operations = $script:pages.Operations
            $patches = @($operations.events | Where-Object type -EQ 'patch')
            # three rings over four months
            $patches | Should -HaveCount 12
            # each ring a fixed offset after the second Tuesday of the month (8th to 14th)
            $rings = @{ ring0 = @('Tuesday', 15, 21); ring1 = @('Thursday', 17, 23); ring2 = @('Saturday', 19, 25) }
            foreach ($patch in $patches) {
                $ring = $rings[$patch.resourceIds[0]]
                $start = [datetime]$patch.start
                $start.DayOfWeek | Should -Be $ring[0] -Because $patch.id
                $start.Day | Should -BeIn ($ring[1]..$ring[2]) -Because $patch.id
            }
            # dates without a time zone: shown as written in every reader's zone
            $patches[0].start | Should -Not -Match '(Z|[+-]\d{2}:\d{2})$'
            $next = $patches | Where-Object { [datetime]$_.start -ge (Get-Date).Date } | Sort-Object { [datetime]$_.start } | Select-Object -First 1
            $operations.date | Should -Be ([datetime]$next.start).ToString('yyyy-MM-dd')
            # the week it opens on shows all three kinds
            $first = [datetime]$operations.date
            $first = $first.AddDays(-(([int]$first.DayOfWeek + 6) % 7))
            $inWeek = $operations.events | Where-Object { [datetime]$_.start -ge $first -and [datetime]$_.start -lt $first.AddDays(7) }
            @($inWeek.type | Sort-Object -Unique) | Should -Be 'backup', 'change', 'patch'
        }
        It 'opens a modal for a machine link and none for an unknown machine' {
            $operations = $script:pages.Operations
            $machine = (($operations.events | Where-Object type -EQ 'patch')[0].details | Where-Object label -EQ 'Machines').items[0]
            $machine.action | Should -Match '^machine:SRV-'
            $global:EventCalendarDemoModals.Clear()
            $global:EventData = [pscustomobject]@{ action = $machine.action }
            & $operations.onAction.ScriptBlock
            $global:EventCalendarDemoModals | Should -HaveCount 1
            $global:EventData = [pscustomobject]@{ action = 'machine:SRV-NONE' }
            & $operations.onAction.ScriptBlock
            $global:EventCalendarDemoModals | Should -HaveCount 1
        }
        It 'names the person in every team event' {
            $people = @{}
            foreach ($row in $script:pages.Team.resources) { $people[$row.id] = $row.title }
            foreach ($row in $script:pages.Team.events | Where-Object type -In 'vacation', 'oncall') {
                $row.title | Should -BeLike "*$($people[$row.resourceIds[0]])" -Because $row.id
            }
        }
        It 'books a free range in a room, and refuses one that is taken' {
            $roomsPage = $script:pages.Rooms
            $before = $Session:EventCalendarRooms.Count
            $first = $Session:EventCalendarRooms['b1']
            $global:EventData = [pscustomobject]@{ start = $first.Start.AddHours(-3).ToString('s'); end = $first.Start.AddHours(-2).ToString('s'); resourceId = $first.Room }
            & $roomsPage.onCreate.ScriptBlock
            $Session:EventCalendarRooms.Count | Should -Be ($before + 1)
            $global:EventCalendarDemoSent.Id | Should -Be 'rooms'
            @($global:EventCalendarDemoSent.Properties.events) | Should -HaveCount ($before + 1)

            $global:EventData = [pscustomobject]@{ start = $first.Start.ToString('s'); end = $first.End.ToString('s'); resourceId = $first.Room }
            & $roomsPage.onCreate.ScriptBlock
            $Session:EventCalendarRooms.Count | Should -Be ($before + 1)
            $global:EventCalendarDemoToasts[-1] | Should -Match 'taken'

            # outside a view with rooms the calendar sends no room: nothing is booked
            $global:EventData = [pscustomobject]@{ start = $first.Start.AddHours(-6).ToString('s'); end = $first.Start.AddHours(-5).ToString('s'); resourceId = $null }
            & $roomsPage.onCreate.ScriptBlock
            $Session:EventCalendarRooms.Count | Should -Be ($before + 1)
        }
        It 'refuses a booking for an unknown room, with bad times, too long, or over the session cap' {
            $roomsPage = $script:pages.Rooms
            $day = $Session:EventCalendarRooms['b1'].Start.Date.AddDays(1)
            $cases = @(
                @{ start = $day.AddHours(8).ToString('s'); end = $day.AddHours(9).ToString('s'); resourceId = 'nowhere'; reason = 'room' }
                @{ start = 'soon'; end = $day.AddHours(9).ToString('s'); resourceId = 'atlas'; reason = 'valid times' }
                @{ start = $day.AddHours(9).ToString('s'); end = $day.AddHours(8).ToString('s'); resourceId = 'atlas'; reason = 'ends after' }
                @{ start = $day.AddHours(6).ToString('s'); end = $day.AddHours(18).ToString('s'); resourceId = 'atlas'; reason = 'at most' }
            )
            foreach ($case in $cases) {
                $before = $Session:EventCalendarRooms.Count
                $global:EventData = [pscustomobject]$case
                & $roomsPage.onCreate.ScriptBlock
                $Session:EventCalendarRooms.Count | Should -Be $before -Because $case.reason
                $global:EventCalendarDemoToasts[-1] | Should -Match $case.reason
            }
            $saved = $Session:EventCalendarRooms
            try {
                $Session:EventCalendarRooms = [ordered]@{}
                foreach ($n in 1..50) { $Session:EventCalendarRooms["x$n"] = [pscustomobject]@{ Id = "x$n"; Room = 'delta'; Start = $day.AddDays(-30); End = $day.AddDays(-30).AddHours(1) } }
                $global:EventData = [pscustomobject]@{ start = $day.AddHours(8).ToString('s'); end = $day.AddHours(9).ToString('s'); resourceId = 'atlas' }
                & $roomsPage.onCreate.ScriptBlock
                $Session:EventCalendarRooms.Count | Should -Be 50
                $global:EventCalendarDemoToasts[-1] | Should -Match 'at most 50'
            } finally {
                $Session:EventCalendarRooms = $saved
            }
        }
        It 'books and moves nothing for a list as the room, or without the check of a booking' {
            $roomsPage = $script:pages.Rooms
            $booking = $Session:EventCalendarRooms['b1']
            $before = $Session:EventCalendarRooms.Count
            $free = $booking.Start.Date.AddDays(3)
            $list = [pscustomobject]@{ id = 'b1'; start = $free.AddHours(8).ToString('s'); end = $free.AddHours(9).ToString('s'); resourceId = @('atlas', 'boreal') }
            $good = [pscustomobject]@{ id = 'b1'; start = $list.start; end = $list.end; resourceId = 'atlas' }
            $state = $booking | ConvertTo-Json
            $global:EventData = $list
            foreach ($handler in 'onCreate', 'onChange') {
                & $roomsPage.$handler.ScriptBlock
                $global:EventCalendarDemoToasts[-1] | Should -Match 'Pick a room' -Because $handler
            }
            # a check that only reports an error returns nothing; the handler itself has to stop then
            $ErrorActionPreference = 'Continue'
            $bookingCheck = Join-Path $TestDrive 'broken.ps1'
            Set-Content -LiteralPath $bookingCheck -Value "function Read-RoomBooking { Write-Error 'broken' }"
            $global:EventData = $good
            foreach ($handler in 'onCreate', 'onChange') { { & $roomsPage.$handler.ScriptBlock } | Should -Throw -ExpectedMessage 'broken' -Because $handler }
            $Session:EventCalendarRooms.Count | Should -Be $before
            $booking | ConvertTo-Json | Should -Be $state
        }
        It 'moves a booking to a free room and back where it was when the room is taken' {
            $roomsPage = $script:pages.Rooms
            $booking = $Session:EventCalendarRooms['b1']
            $start = $booking.Start
            $global:EventData = [pscustomobject]@{ id = 'b1'; start = $start.AddHours(1).ToString('s'); end = $start.AddHours(2).ToString('s'); resourceId = 'boreal' }
            & $roomsPage.onChange.ScriptBlock
            $booking.Room | Should -Be 'boreal'
            $booking.Start | Should -Be $start.AddHours(1)

            $other = $Session:EventCalendarRooms['b2']
            $global:EventData = [pscustomobject]@{ id = 'b1'; start = $other.Start.ToString('s'); end = $other.End.ToString('s'); resourceId = $other.Room }
            & $roomsPage.onChange.ScriptBlock
            $booking.Room | Should -Be 'boreal'
            $global:EventCalendarDemoToasts[-1] | Should -Match 'taken'
        }
        It 'says that a booking is gone after the session ended' {
            $saved = $Session:EventCalendarRooms
            try {
                $Session:EventCalendarRooms = $null
                $global:EventData = [pscustomobject]@{ id = 'b1'; start = '2026-01-05T08:00:00'; end = '2026-01-05T09:00:00'; resourceId = 'atlas' }
                & $script:pages.Rooms.onChange.ScriptBlock
                $global:EventCalendarDemoToasts[-1] | Should -Match 'is gone'
            } finally { $Session:EventCalendarRooms = $saved }
        }
        It 'deletes a booking, and an empty list stays empty' {
            $global:EventData = [pscustomobject]@{ id = 'b3' }
            & $script:pages.Rooms.onDelete.ScriptBlock
            $Session:EventCalendarRooms.Keys | Should -Not -Contain 'b3'
            # the reader deleted every booking: drawing the page again brings no seed bookings back
            foreach ($id in @($Session:EventCalendarRooms.Keys)) {
                $global:EventData = [pscustomobject]@{ id = $id }
                & $script:pages.Rooms.onDelete.ScriptBlock
            }
            $page = $script:app.Pages | Where-Object Name -EQ 'Rooms'
            . $page.Content | Out-Null
            $Session:EventCalendarRooms.Count | Should -Be 0
        }
    }
}

AfterAll {
    Remove-Variable -Scope Global -Name EventData -ErrorAction Ignore
}
