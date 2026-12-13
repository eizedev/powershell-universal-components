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
    It 'is built with links that work outside the repository' {
        $built = & (Join-Path $script:repo 'build' 'Build-Module.ps1') -Module 'PowerShellUniversal.Component.EventCalendar.Demo' -OutputPath (Join-Path $TestDrive 'out')
        $readme = Get-Content -LiteralPath (Join-Path $built.FullName 'README.md') -Raw
        $readme | Should -Match '\]\(https://github\.com/[^)]+/blob/HEAD/modules/PowerShellUniversal\.Component\.EventCalendar\.Demo/Apps/Showcase\.ps1\)'
        Join-Path $built.FullName 'Apps' 'Showcase.ps1' | Should -Exist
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
            # Set-UDEventCalendarData sends through PSU's Set-UDElement: record what it sends
            & $script:calendar { function script:Set-UDElement { param($Id, $Properties) $global:EventCalendarDemoSent = @{ Id = $Id; Properties = $Properties } } }

            $app = . (Join-Path $script:demo 'Apps' 'Showcase.ps1')
            $script:pages = @{}
            foreach ($page in $app.Pages) {
                # dot-sourced: the stub $Session keeps the bookings in this scope, where the tests read them
                $script:pages[$page.Name] = . $page.Content | Where-Object { $_ -is [hashtable] -and $_.type -eq 'ud-eventcalendar' }
            }
        }
        AfterAll {
            foreach ($name in 'New-UDApp', 'New-UDPage', 'Show-UDToast', 'New-UDTypography') { Remove-Item -Path "function:$name" -ErrorAction Ignore }
            & $script:calendar { Remove-Item -Path 'function:Set-UDElement' -ErrorAction Ignore }
            Remove-Variable -Scope Global -Name EventCalendarDemoToasts, EventCalendarDemoSent -ErrorAction Ignore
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
        It 'builds the patch series from patch day, with machines as action links' {
            $patches = @($script:pages.Operations.events | Where-Object type -EQ 'patch')
            # three rings over four months
            $patches | Should -HaveCount 12
            foreach ($patch in $patches | Where-Object { $_.resourceIds -contains 'ring0' }) {
                # ring 0: the Tuesday a week after the second Tuesday of the month
                $start = [datetime]$patch.start
                $start.DayOfWeek | Should -Be 'Tuesday'
                $start.Day | Should -BeIn (15..21)
            }
            $machines = ($patches[0].details | Where-Object label -EQ 'Machines').items
            $machines.action | Should -Match '^machine:SRV-'
        }
        It 'books a free range in a room, and refuses one that is taken' {
            $rooms = $script:pages.Rooms
            $before = $Session:EventCalendarRooms.Count
            $first = $Session:EventCalendarRooms[0]
            $global:EventData = [pscustomobject]@{ start = $first.Start.AddHours(-3).ToString('s'); end = $first.Start.AddHours(-2).ToString('s'); resourceId = $first.Room }
            & $rooms.onCreate.ScriptBlock
            $Session:EventCalendarRooms.Count | Should -Be ($before + 1)
            $global:EventCalendarDemoSent.Id | Should -Be 'rooms'
            @($global:EventCalendarDemoSent.Properties.events) | Should -HaveCount ($before + 1)

            $global:EventData = [pscustomobject]@{ start = $first.Start.ToString('s'); end = $first.End.ToString('s'); resourceId = $first.Room }
            & $rooms.onCreate.ScriptBlock
            $Session:EventCalendarRooms.Count | Should -Be ($before + 1)
            $global:EventCalendarDemoToasts[-1] | Should -Match 'taken'
        }
        It 'moves a booking to a free room and back where it was when the room is taken' {
            $rooms = $script:pages.Rooms
            $booking = $Session:EventCalendarRooms | Where-Object Id -EQ 'b1'
            $start = $booking.Start
            $global:EventData = [pscustomobject]@{ id = 'b1'; start = $start.AddHours(1).ToString('s'); end = $start.AddHours(2).ToString('s'); resourceId = 'boreal' }
            & $rooms.onChange.ScriptBlock
            $booking.Room | Should -Be 'boreal'
            $booking.Start | Should -Be $start.AddHours(1)

            $other = $Session:EventCalendarRooms | Where-Object Id -EQ 'b2'
            $global:EventData = [pscustomobject]@{ id = 'b1'; start = $other.Start.ToString('s'); end = $other.End.ToString('s'); resourceId = $other.Room }
            & $rooms.onChange.ScriptBlock
            $booking.Room | Should -Be 'boreal'
            $global:EventCalendarDemoToasts[-1] | Should -Match 'taken'
        }
    }
}

AfterAll {
    Remove-Variable -Scope Global -Name EventData -ErrorAction Ignore
}
