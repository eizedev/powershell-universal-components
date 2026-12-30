<#
    Examples of the event calendar pages (docs/eventcalendar/), in the format of examples.ps1: Build-Site.ps1
    runs each block with the real New-UDEventCalendar. The dates follow the day of the build, so "this week",
    "this month" and "today" stay true.
#>

@(
    #region EventCalendar
    @{ Section = 'EventCalendar'; Title = 'Which maintenance windows overlap this week?'; Text = 'Patch windows, a firmware update and the nightly backups on a resource timeline, one row per ring or system. Click a window for its details. Search, the type filter and the exports work on what you see.'; Code = {
            $rows = @(
                [pscustomobject]@{ Id = 'ring0'; Title = 'Ring 0 - Pilot'; Group = 'Patching' }
                [pscustomobject]@{ Id = 'ring1'; Title = 'Ring 1 - Servers'; Group = 'Patching' }
                [pscustomobject]@{ Id = 'ring2'; Title = 'Ring 2 - Broad'; Group = 'Patching' }
                [pscustomobject]@{ Id = 'storage'; Title = 'Storage array'; Group = 'Maintenance' }
                [pscustomobject]@{ Id = 'network'; Title = 'Core network'; Group = 'Maintenance' }
                [pscustomobject]@{ Id = 'backup'; Title = 'Backup jobs'; Group = 'Backup' }
            )
            # Monday of this week, without a time zone: the same clock times for every reader
            $today = [datetime]::SpecifyKind((Get-Date).Date, 'Unspecified')
            $monday = $today.AddDays(-(([int]$today.DayOfWeek + 6) % 7))
            $windows = @(
                [pscustomobject]@{ Id = 'p0'; Title = 'Patch window Ring 0'; Start = $monday.AddHours(18); End = $monday.AddHours(22); Row = 'ring0'; Kind = 'patch'; Owner = 'Team Windows' }
                [pscustomobject]@{ Id = 'p1'; Title = 'Patch window Ring 1'; Start = $monday.AddHours(22); End = $monday.AddHours(26); Row = 'ring1'; Kind = 'patch'; Owner = 'Team Windows' }
                [pscustomobject]@{ Id = 'p2'; Title = 'Patch window Ring 2'; Start = $monday.AddHours(26); End = $monday.AddHours(30); Row = 'ring2'; Kind = 'patch'; Owner = 'Team Windows' }
                [pscustomobject]@{ Id = 'm1'; Title = 'Firmware update'; Start = $monday.AddHours(19); End = $monday.AddHours(23); Row = 'storage'; Kind = 'maintenance'; Owner = 'Team Storage' }
                [pscustomobject]@{ Id = 'm2'; Title = 'Switch replacement'; Start = $monday.AddHours(23); End = $monday.AddHours(27); Row = 'network'; Kind = 'maintenance'; Owner = 'Team Network' }
                foreach ($day in 0..6) { [pscustomobject]@{ Id = "b$day"; Title = 'Full backup'; Start = $monday.AddDays($day).AddHours(1); End = $monday.AddDays($day).AddHours(4); Row = 'backup'; Kind = 'backup'; Owner = 'Team Storage' } }
            )
            $events = $windows | ConvertTo-UDEventCalendarData -Resource Row -Type Kind -Subtitle Owner -Details { [ordered]@{ Owner = $_.Owner } }
            New-UDEventCalendar -Events $events -Resources $rows -View ResourceTimelineWeek -Date $monday -Locale en-GB -ScrollTime '17:00' `
                -Types ([ordered]@{ patch = 'Patch window'; maintenance = 'Maintenance'; backup = 'Backup' }) -Search -TypeFilter -Export Csv, Ics -OnEventClick { Show-UDToast -Message $EventData.title }
        }
    }
    @{ Section = 'EventCalendar'; Title = 'Who is away or on call this month?'; Text = 'Vacations and on-call duty are all-day events. -AllDay names the column that marks them. End is the day after the last day.'; Code = {
            # the first of this month, without a time zone
            $first = [datetime]::SpecifyKind((Get-Date -Day 1).Date, 'Unspecified')
            $absences = @(
                [pscustomobject]@{ Id = 1; Title = 'Vacation Anna'; Start = $first.AddDays(6); End = $first.AddDays(11); AllDay = $true; Type = 'vacation' }
                [pscustomobject]@{ Id = 2; Title = 'On call Ben'; Start = $first.AddDays(-1); End = $first.AddDays(6); AllDay = $true; Type = 'oncall' }
                [pscustomobject]@{ Id = 3; Title = 'On call Carla'; Start = $first.AddDays(6); End = $first.AddDays(13); AllDay = $true; Type = 'oncall' }
                [pscustomobject]@{ Id = 4; Title = 'On call Ben'; Start = $first.AddDays(13); End = $first.AddDays(20); AllDay = $true; Type = 'oncall' }
                [pscustomobject]@{ Id = 5; Title = 'Training Ben'; Start = $first.AddDays(1); End = $first.AddDays(3); AllDay = $true; Type = 'training' }
                [pscustomobject]@{ Id = 6; Title = 'Vacation Dana'; Start = $first.AddDays(20); End = $first.AddDays(32); AllDay = $true; Type = 'vacation' }
                [pscustomobject]@{ Id = 7; Title = 'On call Carla'; Start = $first.AddDays(20); End = $first.AddDays(27); AllDay = $true; Type = 'oncall' }
                [pscustomobject]@{ Id = 8; Title = 'Team meeting'; Start = $first.AddHours(10); End = $first.AddHours(11); Type = 'meeting' }
                [pscustomobject]@{ Id = 9; Title = 'Team meeting'; Start = $first.AddDays(14).AddHours(10); End = $first.AddDays(14).AddHours(11); Type = 'meeting' }
                [pscustomobject]@{ Id = 10; Title = 'Year review'; Start = $first.AddDays(16).AddHours(14); End = $first.AddDays(16).AddHours(16); Type = 'meeting' }
            )
            New-UDEventCalendar -Events ($absences | ConvertTo-UDEventCalendarData -AllDay AllDay) -View DayGridMonth -Date $first -Locale en-GB -NoPanel `
                -Types ([ordered]@{ vacation = 'Vacation'; oncall = 'On call'; training = 'Training'; meeting = 'Meeting' })
        }
    }
    @{ Section = 'EventCalendar'; Title = 'What does a backup job cover, and how long did its last runs take?'; Text = 'Click a backup job. The panel shows every kind of block. Its machines are action links that call -OnAction.'; Code = {
            $jobs = @(
                [pscustomobject]@{ Id = 'bk1'; Title = 'Backup databases'; Day = 1; Hour = 19; Machines = 'SRV-SQL01', 'SRV-SQL02'; Runs = 82, 95, 88, 140, 91 }
                [pscustomobject]@{ Id = 'bk2'; Title = 'Backup file servers'; Day = 0; Hour = 18; Machines = 'SRV-FS01', 'SRV-FS02'; Runs = 61, 58, 66, 70, 64 }
                [pscustomobject]@{ Id = 'bk3'; Title = 'Backup mail'; Day = 2; Hour = 20; Machines = , 'SRV-MAIL01'; Runs = 44, 47, 0, 45, 52 }
                [pscustomobject]@{ Id = 'bk4'; Title = 'Backup databases'; Day = 3; Hour = 19; Machines = 'SRV-SQL01', 'SRV-SQL02'; Runs = 95, 88, 140, 91, 87 }
                [pscustomobject]@{ Id = 'bk5'; Title = 'Backup file servers'; Day = 4; Hour = 18; Machines = 'SRV-FS01', 'SRV-FS02'; Runs = 58, 66, 70, 64, 62 }
            )
            # Monday of this week, without a time zone: the same clock times for every reader
            $today = [datetime]::SpecifyKind((Get-Date).Date, 'Unspecified')
            $monday = $today.AddDays(-(([int]$today.DayOfWeek + 6) % 7))
            $events = $jobs | Select-Object Id, Title, Machines, Runs, @{ n = 'Start'; e = { $monday.AddDays($_.Day).AddHours($_.Hour) } },
                @{ n = 'End'; e = { $monday.AddDays($_.Day).AddHours($_.Hour + 1.5) } }, @{ n = 'Type'; e = { 'backup' } } |
                ConvertTo-UDEventCalendarData -Details {
                    [ordered]@{
                        Ticket   = New-UDEventCalendarLink -Text 'CHG0041872' -Url '/ops/changes/CHG0041872'
                        Owner    = 'Team Storage'
                        Plan     = 'Quiesce the services', 'Snapshot', 'Copy to the repository'
                        Machines = $_.Machines | ForEach-Object { New-UDEventCalendarLink -Text $_ -Action "machine:$_" }
                        VMs      = New-UDEventCalendarTable -Data ($_.Machines | ForEach-Object { [pscustomobject]@{ VM = $_ -replace '^SRV', 'VM'; GB = 840 } })
                        Runs     = New-UDEventCalendarHistory -Runs $_.Runs -Planned 90 -Unit min
                    }
                }
            New-UDEventCalendar -Events $events -View TimeGridWeek -Date $monday -Locale en-GB -ScrollTime '15:00' `
                -Actions ([ordered]@{ open = 'Open in PSU' }) -OnAction { Show-UDToast -Message $EventData.action }
        }
    }
    @{ Section = 'EventCalendar'; Title = 'Which room is free when today?'; Text = 'Drag a booking to another time or room, pull its end, or select a free range to book it. On this page the calendar shows the $EventData the script would get.'; Code = {
            $rooms = 'Atlas', 'Boreal', 'Cirrus', 'Delta', 'Echo', 'Fjord' | ForEach-Object { [pscustomobject]@{ Id = $_; Title = $_ } }
            # today, without a time zone
            $day = [datetime]::SpecifyKind((Get-Date).Date, 'Unspecified')
            $bookings = @(
                [pscustomobject]@{ Id = 'b1'; Title = 'Ops meeting'; Start = $day.AddHours(8.5); End = $day.AddHours(9.5); Room = 'Atlas' }
                [pscustomobject]@{ Id = 'b2'; Title = 'Change board'; Start = $day.AddHours(10); End = $day.AddHours(11.5); Room = 'Atlas' }
                [pscustomobject]@{ Id = 'b3'; Title = 'Interview'; Start = $day.AddHours(9); End = $day.AddHours(10); Room = 'Boreal' }
                [pscustomobject]@{ Id = 'b4'; Title = 'Workshop'; Start = $day.AddHours(11); End = $day.AddHours(14); Room = 'Boreal' }
                [pscustomobject]@{ Id = 'b5'; Title = 'Vendor call'; Start = $day.AddHours(13); End = $day.AddHours(14); Room = 'Cirrus' }
                [pscustomobject]@{ Id = 'b6'; Title = 'Onboarding'; Start = $day.AddHours(8); End = $day.AddHours(12); Room = 'Delta' }
                [pscustomobject]@{ Id = 'b7'; Title = 'Retro'; Start = $day.AddHours(12.5); End = $day.AddHours(13.5); Room = 'Echo' }
                [pscustomobject]@{ Id = 'b8'; Title = 'Planning'; Start = $day.AddHours(9.5); End = $day.AddHours(11); Room = 'Fjord' }
            )
            # six rooms need less than the default 680 px
            New-UDEventCalendar -Id 'rooms' -Events ($bookings | ConvertTo-UDEventCalendarData -Resource Room) -Resources $rooms -View ResourceTimelineDay `
                -Date $day -Locale en-GB -ScrollTime '08:00' -Height 420px -NoPanel -OnChange {
                    Show-UDToast -Message "$($EventData.title): $($EventData.start)"
                } -OnCreate {
                    Show-UDToast -Message "New booking in $($EventData.resourceId) at $($EventData.start)"
                }
        }
    }
    @{ Section = 'EventCalendar'; Title = 'How does a calendar take my app''s colours?'; Text = 'Two type colours and smaller corners, set with -Style for this calendar only.'; Code = {
            # Monday of this week, without a time zone: the same clock times for every reader
            $today = [datetime]::SpecifyKind((Get-Date).Date, 'Unspecified')
            $monday = $today.AddDays(-(([int]$today.DayOfWeek + 6) % 7))
            $events = @(
                [pscustomobject]@{ Id = 1; Title = 'Release 4.2'; Start = $monday.AddHours(10); End = $monday.AddHours(12); Type = 'release' }
                [pscustomobject]@{ Id = 2; Title = 'Release 4.2.1'; Start = $monday.AddDays(2).AddHours(14); End = $monday.AddDays(2).AddHours(15.5); Type = 'release' }
                [pscustomobject]@{ Id = 3; Title = 'Code freeze'; Start = $monday.AddDays(3).AddHours(8); End = $monday.AddDays(3).AddHours(18); Type = 'freeze' }
                [pscustomobject]@{ Id = 4; Title = 'Code freeze'; Start = $monday.AddDays(4).AddHours(8); End = $monday.AddDays(4).AddHours(18); Type = 'freeze' }
            ) | ConvertTo-UDEventCalendarData
            New-UDEventCalendar -Events $events -View TimeGridWeek -Date $monday -Locale en-GB -ScrollTime '08:00' -NoPanel `
                -Types ([ordered]@{ release = 'Release'; freeze = 'Code freeze' }) `
                -Style @{ '--psu-calendar-type-1' = '#7b1fa2'; '--psu-calendar-type-2' = '#00838f'; '--psu-calendar-radius' = '2px' }
        }
    }
    @{ Section = 'EventCalendar'; Title = 'How does a type keep its colour in every calendar?'; Text = 'Backup is always blue and Patch always orange, whatever the order of the types.'; Code = {
            # Monday of this week, without a time zone: the same clock times for every reader
            $today = [datetime]::SpecifyKind((Get-Date).Date, 'Unspecified')
            $monday = $today.AddDays(-(([int]$today.DayOfWeek + 6) % 7))
            $colors = @{ Backup = '#1771be', '#71b7ff'; Patch = '#d97d00', '#ffbc82' }    # light, dark; share it in the app
            $events = @(
                [pscustomobject]@{ Id = 1; Title = 'Patch ring 1'; Start = $monday.AddHours(9); End = $monday.AddHours(11); Type = 'Patch' }
                [pscustomobject]@{ Id = 2; Title = 'Mail backup'; Start = $monday.AddDays(1).AddHours(10); End = $monday.AddDays(1).AddHours(12); Type = 'Backup' }
                [pscustomobject]@{ Id = 3; Title = 'Patch ring 2'; Start = $monday.AddDays(2).AddHours(9); End = $monday.AddDays(2).AddHours(12); Type = 'Patch' }
            ) | ConvertTo-UDEventCalendarData
            New-UDEventCalendar -Events $events -View TimeGridWeek -Date $monday -Locale en-GB -ScrollTime '08:00' -TypeFilter -NoPanel -ColorMap $colors
        }
    }
    #endregion
)
