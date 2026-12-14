<#
    Showcase app for PowerShellUniversal.Component.EventCalendar: three pages with generated data.
    Operations: recurring patch windows, changes and backup jobs on a resource timeline, with details,
    machines as links and actions that open a PSU modal. Team: vacations, on-call duty and public
    holidays, one row per person. Rooms: room booking, created by selecting a range.

    Data is generated with a fixed seed, with dates counted from the current week. All dates are
    wall-clock times without a time zone (DateTimeKind Unspecified): every reader sees them as written,
    and they compare with the times $EventData sends. The data counts from the server's clock; the calendar's
    now line and Today follow the reader's browser (-TimeZone local), so the two can differ by a day. Bookings live in $Session, in the server's memory
    for the reader's session: each reader books only for themselves, and nothing is written to disk.

    Use it through the module (an app's content is then: New-UDEventCalendarShowcase), or copy this
    file into an app as it is.
#>

$now = [datetime]::SpecifyKind((Get-Date), 'Unspecified')
$today = $now.Date
$monday = $today.AddDays(-(([int]$today.DayOfWeek + 6) % 7))

#region Operations data
$machines = @{
    'SRV-SQL01' = @{ OS = 'Windows Server 2022'; Role = 'SQL cluster node 1'; Customer = 'Internal' }
    'SRV-SQL02' = @{ OS = 'Windows Server 2022'; Role = 'SQL cluster node 2'; Customer = 'Internal' }
    'SRV-WEB01' = @{ OS = 'Windows Server 2019'; Role = 'IIS, customer portal'; Customer = 'Customer North' }
    'SRV-WEB02' = @{ OS = 'Windows Server 2019'; Role = 'IIS, customer portal'; Customer = 'Customer North' }
    'SRV-APP03' = @{ OS = 'Ubuntu 24.04'; Role = 'Application server'; Customer = 'Customer South' }
    'SRV-DC01'  = @{ OS = 'Windows Server 2025'; Role = 'Domain controller'; Customer = 'Internal' }
    'SRV-FS01'  = @{ OS = 'Windows Server 2022'; Role = 'File server'; Customer = 'Customer South' }
}
$operationsRows = @(
    [pscustomobject]@{ Id = 'ring0'; Title = 'Ring 0 - Pilot'; Group = 'Patching' }
    [pscustomobject]@{ Id = 'ring1'; Title = 'Ring 1 - Servers'; Group = 'Patching' }
    [pscustomobject]@{ Id = 'ring2'; Title = 'Ring 2 - Critical'; Group = 'Patching' }
    [pscustomobject]@{ Id = 'changes'; Title = 'Changes'; Group = 'Maintenance' }
    [pscustomobject]@{ Id = 'bk-prod'; Title = 'Job production VMs'; Group = 'Backup' }
    [pscustomobject]@{ Id = 'bk-db'; Title = 'Job databases'; Group = 'Backup' }
    [pscustomobject]@{ Id = 'bk-fs'; Title = 'Job file servers'; Group = 'Backup' }
)

# the patch series: the second Tuesday of each month (patch day), each ring a fixed offset after it
$rings = @(
    @{
        Ring = 'ring0'; Days = 7; Start = 20; Hours = 3; Owner = 'Team Windows'; Machines = 'SRV-WEB02', 'SRV-APP03'
        Plan = 'Snapshot all machines', 'Install updates', 'Restart', 'Check services'
    }
    @{
        Ring = 'ring1'; Days = 9; Start = 22; Hours = 4; Owner = 'Team Windows'; Machines = 'SRV-WEB01', 'SRV-FS01', 'SRV-DC01'
        Plan = 'Set maintenance mode in monitoring', 'Install updates', 'Restart one by one', 'End maintenance mode'
    }
    @{
        Ring = 'ring2'; Days = 11; Start = 6; Hours = 4; Owner = 'Team Infrastructure'; Machines = 'SRV-SQL01', 'SRV-SQL02'
        Plan = 'Announce in the change channel', 'Fail over node 1', 'Patch node 1', 'Fail back', 'Patch node 2'
    }
)
$operations = [System.Collections.Generic.List[object]]::new()
foreach ($offset in -1..2) {
    $first = [datetime]::new($monday.AddMonths($offset).Year, $monday.AddMonths($offset).Month, 1)
    $patchDay = $first.AddDays((9 - [int]$first.DayOfWeek) % 7 + 7)
    foreach ($ring in $rings) {
        $start = $patchDay.AddDays($ring.Days).AddHours($ring.Start)
        $ticket = 'CHG{0:yyMM}{1}' -f $patchDay, $ring.Ring.Substring(4)
        $operations.Add([pscustomobject]@{
                Id = "patch-$($ring.Ring)-$($patchDay.ToString('yyyyMM'))"; Title = "Patch window $($ring.Ring.Replace('ring', 'Ring '))"
                Start = $start; End = $start.AddHours($ring.Hours); Resource = $ring.Ring; Type = 'patch'
                Ticket = $ticket; Owner = $ring.Owner; Recurrence = "Monthly, patch day + $($ring.Days) days"
                Plan = $ring.Plan; Machines = $ring.Machines
            })
    }
}
# the calendar opens on the week of the next patch window; the changes fall into that week and the
# backup jobs run up to its end, so all three kinds are in view
$nextPatch = ($operations | Where-Object { $_.Start -ge $today } | Sort-Object Start | Select-Object -First 1).Start
$patchWeek = $nextPatch.Date.AddDays(-(([int]$nextPatch.DayOfWeek + 6) % 7))
$changes = @(
    @{
        Day = 2; Hour = 19; Hours = 2; Title = 'Storage firmware 9.4.2'; Ticket = 'CHG0041872'; Owner = 'Team Storage'; Machines = @('SRV-FS01')
        Plan = 'Update controller A', 'Check paths', 'Update controller B'
    }
    @{
        Day = 4; Hour = 18; Hours = 1; Title = 'Certificate renewal, customer portal'; Ticket = 'CHG0041877'; Owner = 'Team Web'
        Machines = 'SRV-WEB01', 'SRV-WEB02'; Plan = 'Import the new certificate', 'Switch the binding', 'Test the portal'
    }
)
foreach ($change in $changes) {
    $start = $patchWeek.AddDays($change.Day).AddHours($change.Hour)
    $operations.Add([pscustomobject]@{
            Id = $change.Ticket; Title = $change.Title; Start = $start; End = $start.AddHours($change.Hours); Resource = 'changes'; Type = 'change'
            Ticket = $change.Ticket; Owner = $change.Owner; Recurrence = 'Once'; Plan = $change.Plan; Machines = $change.Machines
        })
}
# nightly backup jobs from two weeks back to the end of the patch week; run history from a fixed seed,
# one failed run
$rng = [System.Random]::new(7)
$jobs = @(
    @{
        Job = 'bk-prod'; Name = 'Production VMs'; Hour = 22; Minutes = 210
        Vms = @(@{ VM = 'VM-WEB01'; GB = 120 }, @{ VM = 'VM-WEB02'; GB = 118 }, @{ VM = 'VM-APP03'; GB = 260 }, @{ VM = 'VM-DC01'; GB = 80 })
    }
    @{ Job = 'bk-db'; Name = 'Databases'; Hour = 23; Minutes = 90; Vms = @(@{ VM = 'VM-SQL01'; GB = 840 }, @{ VM = 'VM-SQL02'; GB = 830 }) }
    @{ Job = 'bk-fs'; Name = 'File servers'; Hour = 1; Minutes = 120; Vms = @(@{ VM = 'VM-FS01'; GB = 2100 }) }
)
foreach ($job in $jobs) {
    foreach ($day in -14..(($patchWeek - $monday).Days + 6)) {
        $start = $monday.AddDays($day).AddHours($job.Hour)
        # the ten runs before this one; only a job that has run so far has a history
        $runs = foreach ($run in 1..10) {
            [pscustomobject]@{
                Label = $start.AddDays($run - 11).ToString('yyyy-MM-dd'); Value = [math]::Round($job.Minutes * (0.75 + 0.55 * $rng.NextDouble()))
                Failed = $run -eq 7 -and $job.Job -eq 'bk-db'
            }
        }
        if ($start -gt $now) { $runs = $null }
        $operations.Add([pscustomobject]@{
                Id = "$($job.Job)-$($start.ToString('yyyyMMdd'))"; Title = "Backup $($job.Name)"; Start = $start; End = $start.AddMinutes($job.Minutes)
                Resource = $job.Job; Type = 'backup'; Owner = 'Team Storage'; Recurrence = 'Daily'; Planned = $job.Minutes
                Vms = $job.Vms | ForEach-Object { [pscustomobject]$_ }; Runs = $runs
            })
    }
}
$operationEvents = $operations | ConvertTo-UDEventCalendarData -Resource Resource -Type Type -Subtitle Owner -Details {
    $row = $_
    $details = [ordered]@{}
    if ($row.Ticket) { $details.Ticket = New-UDEventCalendarLink -Text $row.Ticket -Action "ticket:$($row.Ticket)" }
    $details.Owner = $row.Owner
    $details.Recurrence = $row.Recurrence
    if ($row.Plan) { $details.Plan = $row.Plan }
    if ($row.Machines) { $details.Machines = foreach ($name in $row.Machines) { New-UDEventCalendarLink -Text $name -Action "machine:$name" } }
    if ($row.Vms) { $details.'Virtual machines' = New-UDEventCalendarTable -Data $row.Vms -Columns VM, GB -Titles 'VM', 'Size (GB)' }
    if ($row.Runs) { $details.'How long did the last 10 runs take?' = New-UDEventCalendarHistory -Runs $row.Runs -Planned $row.Planned -Unit min }
    $details
}
#endregion

#region Team data
$people = @(
    [pscustomobject]@{ Id = 'anna'; Title = 'Anna Keller'; Group = 'Team Windows' }
    [pscustomobject]@{ Id = 'ben'; Title = 'Ben Neumann'; Group = 'Team Windows' }
    [pscustomobject]@{ Id = 'chris'; Title = 'Chris Brandt'; Group = 'Team Windows' }
    [pscustomobject]@{ Id = 'dana'; Title = 'Dana Yilmaz'; Group = 'Team Storage' }
    [pscustomobject]@{ Id = 'eli'; Title = 'Eli Weber'; Group = 'Team Storage' }
    [pscustomobject]@{ Id = 'holidays'; Title = 'Public holidays'; Group = 'Calendar' }
)
$team = [System.Collections.Generic.List[object]]::new()
# on-call duty: one person per team and week, in turn
foreach ($week in -4..8) {
    foreach ($group in 'Team Windows', 'Team Storage') {
        $members = @($people | Where-Object Group -EQ $group)
        $person = $members[($week + 40) % $members.Count]
        $team.Add([pscustomobject]@{
                Id = "oncall-$($person.Id)-$week"; Title = "On call: $($person.Title)"; Start = $monday.AddDays(7 * $week); End = $monday.AddDays(7 * $week + 7)
                AllDay = $true; Resource = $person.Id; Type = 'oncall'; Note = "$group, phone in the duty roster"
            })
    }
}
$rng = [System.Random]::new(11)
foreach ($person in $people | Where-Object Id -NE 'holidays') {
    foreach ($block in 1..2) {
        $start = $monday.AddDays($rng.Next(-20, 60))
        $days = $rng.Next(2, 10)
        $deputy = $people | Where-Object { $_.Group -eq $person.Group -and $_.Id -ne $person.Id } | Select-Object -First 1
        $team.Add([pscustomobject]@{
                Id = "vacation-$($person.Id)-$block"; Title = "Vacation: $($person.Title)"; Start = $start; End = $start.AddDays($days); AllDay = $true
                Resource = $person.Id; Type = 'vacation'; Note = "Deputy: $($deputy.Title)"
            })
    }
}
# fixed-date holidays as examples; real ones depend on the country and region
foreach ($year in $monday.AddMonths(-1).Year..$monday.AddMonths(2).Year) {
    $holidays = @(
        @{ Date = '01-01'; Name = 'New Year' }, @{ Date = '05-01'; Name = 'Labour Day' }
        @{ Date = '12-25'; Name = 'Christmas Day' }, @{ Date = '12-26'; Name = 'Boxing Day' }
    )
    foreach ($holiday in $holidays) {
        $date = [datetime]::ParseExact("$year-$($holiday.Date)", 'yyyy-MM-dd', [cultureinfo]::InvariantCulture)
        $team.Add([pscustomobject]@{
                Id = "holiday-$($date.ToString('yyyyMMdd'))"; Title = $holiday.Name; Start = $date; End = $date.AddDays(1); AllDay = $true
                Resource = 'holidays'; Type = 'holiday'; Note = 'An example holiday'
            })
    }
}
$teamEvents = $team | ConvertTo-UDEventCalendarData -Details { [ordered]@{ Note = $_.Note } }
#endregion

#region Rooms data
$rooms = @(
    [pscustomobject]@{ Id = 'atlas'; Title = 'Atlas (12 seats)'; Group = 'First floor' }
    [pscustomobject]@{ Id = 'boreal'; Title = 'Boreal (6 seats)'; Group = 'First floor' }
    [pscustomobject]@{ Id = 'cirrus'; Title = 'Cirrus (4 seats)'; Group = 'Second floor' }
    [pscustomobject]@{ Id = 'delta'; Title = 'Delta (20 seats)'; Group = 'Second floor' }
)
# the columns of a booking, for the first draw and for what the handlers send back (plain names:
# PSU hands the variables of the app script to its handlers)
$bookingColumns = @{ Resource = 'Room'; Subtitle = 'By'; Type = 'Kind' }
# $EventData comes from the reader's browser, and a reader can send other values than the calendar
# would: a booking is kept only for a known room, with a start before its end, at most
# $maxBookingHours long, and while the session has fewer than $maxBookings bookings.
$maxBookingHours = 10
$maxBookings = 50
# the checked room and times of a booking, or the reason it is refused as text. A handler hands it the
# rooms and the limit: the script block runs in the scope it was made in, where they are not set.
$readBooking = {
    param($Data, [string]$Room, [string[]]$Rooms, [int]$MaxHours)
    $start = [datetime]::MinValue
    $end = [datetime]::MinValue
    $culture = [cultureinfo]::InvariantCulture
    if ($Rooms -notcontains $Room) { return 'Pick a room for the booking.' }
    if (-not [datetime]::TryParse([string]$Data.start, $culture, 'None', [ref]$start) -or
        -not [datetime]::TryParse([string]$Data.end, $culture, 'None', [ref]$end)) { return 'The booking has no valid times.' }
    if ($end -le $start) { return 'A booking ends after it starts.' }
    if (($end - $start).TotalHours -gt $MaxHours) { return "A booking lasts at most $MaxHours hours." }
    [pscustomobject]@{ Start = $start; End = $end; Room = $Room }
}
#endregion

New-UDApp -Title 'Event calendar for PowerShell Universal' -Pages @(
    New-UDPage -Name 'Operations' -Url '/operations' -Content {
        New-UDTypography -Variant body2 -Text ('Patch windows, changes and backup jobs, from the week of the next patch window. ' +
            'Click an event for its details; machines and tickets open a modal. Moving an event only shows what PowerShell receives.')
        $calendar = @{
            Id = 'operations'; Events = $operationEvents; Resources = $operationsRows; View = 'ResourceTimelineWeek'; Date = $nextPatch
            Types = [ordered]@{ patch = 'Patch window'; change = 'Change'; backup = 'Backup' }
            Search = $true; TypeFilter = $true; Export = 'Json', 'Csv', 'Xlsx', 'Ics'; ExportFileName = 'operations'
            Actions = [ordered]@{ open = @{ text = 'Open in a modal'; icon = 'open' } }
        }
        New-UDEventCalendar @calendar -OnChange {
            Show-UDToast -Message "$($EventData.title) would move from $($EventData.oldStart) to $($EventData.start). This demo does not save it."
        } -OnAction {
            $name = $EventData.action -replace '^[a-z]+:'
            if ($EventData.action -like 'machine:*') {
                $machine = $machines[$name]
                if (-not $machine) { return }
                Show-UDModal -Header { New-UDTypography -Variant h6 -Text $name } -Content {
                    $rows = foreach ($key in 'Role', 'OS', 'Customer') { [pscustomobject]@{ Property = $key; Value = $machine[$key] } }
                    New-UDTable -Id "machine-$name" -Data @($rows) -Columns @(
                        New-UDTableColumn -Property Property -Title 'Property'
                        New-UDTableColumn -Property Value -Title 'Value'
                    )
                } -Footer { New-UDButton -Text 'Close' -OnClick { Hide-UDModal } }
            } elseif ($EventData.action -like 'ticket:*') {
                Show-UDModal -Header { New-UDTypography -Variant h6 -Text $name } -Content {
                    New-UDTypography -Text "Your ticket system would show $name here."
                } -Footer { New-UDButton -Text 'Close' -OnClick { Hide-UDModal } }
            } else {
                $selected = $EventData.event
                Show-UDModal -Header { New-UDTypography -Variant h6 -Text $selected.title } -Content {
                    New-UDTypography -Text "$($selected.start) to $($selected.end)"
                } -Footer { New-UDButton -Text 'Close' -OnClick { Hide-UDModal } }
            }
        }
    }
    New-UDPage -Name 'Team' -Url '/team' -Content {
        New-UDTypography -Variant body2 -Text 'Vacations, on-call duty and public holidays, one row per person.'
        $calendar = @{
            Id = 'team'; Events = $teamEvents; Resources = $people; View = 'ResourceTimelineWeek'; Views = 'ResourceTimelineWeek', 'DayGridMonth', 'ListMonth'
            Types = [ordered]@{ vacation = 'Vacation'; oncall = 'On call'; holiday = 'Public holiday' }
            Search = $true; TypeFilter = $true; Export = 'Csv', 'Ics'; ExportFileName = 'team'
        }
        New-UDEventCalendar @calendar
    }
    New-UDPage -Name 'Rooms' -Url '/rooms' -Content {
        New-UDTypography -Variant body2 -Text 'Select a free range in a room to book it, drag a booking to move it. Bookings are kept for your session only.'
        # the bookings of this reader's session by id, three to start with (a dictionary: PowerShell
        # would unroll an empty list to $null once the reader deleted every booking)
        if ($null -eq $Session:EventCalendarRooms) {
            $Session:EventCalendarRooms = [ordered]@{}
            $seed = @(
                [pscustomobject]@{
                    Id = 'b1'; Title = 'Weekly ops meeting'; Start = $today.AddHours(9); End = $today.AddHours(10); Room = 'atlas'; By = 'Anna Keller'; Kind = 'booking'
                }
                [pscustomobject]@{
                    Id = 'b2'; Title = 'Change advisory board'; Start = $today.AddHours(11); End = $today.AddHours(12.5); Room = 'delta'; By = 'Dana Yilmaz'; Kind = 'booking'
                }
                [pscustomobject]@{
                    Id = 'b3'; Title = 'Interview'; Start = $today.AddHours(14); End = $today.AddHours(15); Room = 'cirrus'; By = 'Ben Neumann'; Kind = 'booking'
                }
            )
            foreach ($booking in $seed) { $Session:EventCalendarRooms[$booking.Id] = $booking }
        }
        $calendar = @{
            # only views with a row per room: a booking needs its room
            Id = 'rooms'; Resources = $rooms; View = 'ResourceTimelineDay'; Views = 'ResourceTimelineDay', 'ResourceTimelineWeek'
            Labels = @{ resourceTimelineDay = 'Day'; resourceTimelineWeek = 'Week' }
            ScrollTime = '07:00'; SlotDuration = '00:30'; Types = [ordered]@{ booking = 'Booking' }
            Events = $Session:EventCalendarRooms.Values | ConvertTo-UDEventCalendarData @bookingColumns
        }
        New-UDEventCalendar @calendar -OnCreate {
                        $new = & $readBooking $EventData $EventData.resourceId $rooms.Id $maxBookingHours
            $taken = if ($new -isnot [string]) {
                $Session:EventCalendarRooms.Values | Where-Object { $_.Room -eq $new.Room -and $_.Start -lt $new.End -and $_.End -gt $new.Start }
            }
            if ($new -is [string]) {
                Show-UDToast -Message $new
            } elseif ($Session:EventCalendarRooms.Count -ge $maxBookings) {
                Show-UDToast -Message "A session keeps at most $maxBookings bookings; delete one first."
            } elseif ($taken) {
                Show-UDToast -Message "The room is taken then: $($taken[0].Title)."
            } else {
                $id = [guid]::NewGuid().ToString('n')
                $Session:EventCalendarRooms[$id] = [pscustomobject]@{
                    Id = $id; Title = 'New booking'; Start = $new.Start; End = $new.End; Room = $new.Room; By = 'You'; Kind = 'booking'
                }
            }
            Set-UDEventCalendarData -Id 'rooms' -Events ($Session:EventCalendarRooms.Values | ConvertTo-UDEventCalendarData @bookingColumns)
        } -OnChange {
            $booking = $Session:EventCalendarRooms[[string]$EventData.id]
            $room = if ($EventData.resourceId) { $EventData.resourceId } else { $booking.Room }
            $moved = if ($booking) { & $readBooking $EventData $room $rooms.Id $maxBookingHours }
            $taken = if ($moved -and $moved -isnot [string]) {
                $Session:EventCalendarRooms.Values | Where-Object { $_.Id -ne $booking.Id -and $_.Room -eq $moved.Room -and $_.Start -lt $moved.End -and $_.End -gt $moved.Start }
            }
            if (-not $booking) {
                Show-UDToast -Message 'That booking is gone.'
            } elseif ($moved -is [string]) {
                Show-UDToast -Message "$moved The booking stays where it was."
            } elseif ($taken) {
                Show-UDToast -Message 'The room is taken then; the booking stays where it was.'
            } else {
                $booking.Start = $moved.Start; $booking.End = $moved.End; $booking.Room = $moved.Room
            }
            Set-UDEventCalendarData -Id 'rooms' -Events ($Session:EventCalendarRooms.Values | ConvertTo-UDEventCalendarData @bookingColumns)
        } -OnDelete {
            $Session:EventCalendarRooms.Remove([string]$EventData.id)
        }
    }
)
