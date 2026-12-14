<#
    Examples of the event calendar pages (docs/eventcalendar/), in the format of examples.ps1: Build-Site.ps1
    runs each block with the real New-UDEventCalendar. The dates are fixed, so every build draws the same week.
#>

@(
    #region EventCalendar
    @{ Section = 'EventCalendar'; Title = 'A week of maintenance windows'; Text = 'Patch windows, a firmware update and the nightly backups on a resource timeline, one row per ring or system. A click opens the panel with the details; search, the type filter and the export buttons work on what the reader sees.'; Code = {
            $rows = @(
                [pscustomobject]@{ Id = 'ring0'; Title = 'Ring 0 - Pilot'; Group = 'Patching' }
                [pscustomobject]@{ Id = 'ring1'; Title = 'Ring 1 - Servers'; Group = 'Patching' }
                [pscustomobject]@{ Id = 'ring2'; Title = 'Ring 2 - Broad'; Group = 'Patching' }
                [pscustomobject]@{ Id = 'storage'; Title = 'Storage array'; Group = 'Maintenance' }
                [pscustomobject]@{ Id = 'network'; Title = 'Core network'; Group = 'Maintenance' }
                [pscustomobject]@{ Id = 'backup'; Title = 'Backup jobs'; Group = 'Backup' }
            )
            $monday = [datetime]'2026-12-14'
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
    @{ Section = 'EventCalendar'; Title = 'All-day events on a month'; Text = 'Vacations and on-call duty as all-day events, next to a few meetings: -AllDay names the column that says so, and End is the day after the last day. The month shows them as bars across the days.'; Code = {
            $absences = @(
                [pscustomobject]@{ Id = 1; Title = 'Vacation Anna'; Start = '2026-12-07'; End = '2026-12-12'; AllDay = $true; Type = 'vacation' }
                [pscustomobject]@{ Id = 2; Title = 'On call Ben'; Start = '2026-11-30'; End = '2026-12-07'; AllDay = $true; Type = 'oncall' }
                [pscustomobject]@{ Id = 3; Title = 'On call Carla'; Start = '2026-12-07'; End = '2026-12-14'; AllDay = $true; Type = 'oncall' }
                [pscustomobject]@{ Id = 4; Title = 'On call Ben'; Start = '2026-12-14'; End = '2026-12-21'; AllDay = $true; Type = 'oncall' }
                [pscustomobject]@{ Id = 5; Title = 'Training Ben'; Start = '2026-12-02'; End = '2026-12-04'; AllDay = $true; Type = 'training' }
                [pscustomobject]@{ Id = 6; Title = 'Vacation Dana'; Start = '2026-12-21'; End = '2027-01-02'; AllDay = $true; Type = 'vacation' }
                [pscustomobject]@{ Id = 7; Title = 'On call Carla'; Start = '2026-12-21'; End = '2026-12-28'; AllDay = $true; Type = 'oncall' }
                [pscustomobject]@{ Id = 8; Title = 'Team meeting'; Start = '2026-12-01T10:00'; End = '2026-12-01T11:00'; Type = 'meeting' }
                [pscustomobject]@{ Id = 9; Title = 'Team meeting'; Start = '2026-12-15T10:00'; End = '2026-12-15T11:00'; Type = 'meeting' }
                [pscustomobject]@{ Id = 10; Title = 'Year review'; Start = '2026-12-17T14:00'; End = '2026-12-17T16:00'; Type = 'meeting' }
            )
            # taller than the default 640 px, so a day shows two bars and a meeting
            New-UDEventCalendar -Events ($absences | ConvertTo-UDEventCalendarData -AllDay AllDay) -View DayGridMonth -Date '2026-12-01' -Locale en-GB -Height 740px -NoPanel `
                -Types ([ordered]@{ vacation = 'Vacation'; oncall = 'On call'; training = 'Training'; meeting = 'Meeting' })
        }
    }
    @{ Section = 'EventCalendar'; Title = 'A detail panel built from data'; Text = 'Click the backup job to see every kind of block in the panel. Its machines are action links: a click sends the action to -OnAction.'; Code = {
            $jobs = @(
                [pscustomobject]@{ Id = 'bk1'; Title = 'Backup databases'; Day = 1; Hour = 19; Machines = 'SRV-SQL01', 'SRV-SQL02'; Runs = 82, 95, 88, 140, 91 }
                [pscustomobject]@{ Id = 'bk2'; Title = 'Backup file servers'; Day = 0; Hour = 18; Machines = 'SRV-FS01', 'SRV-FS02'; Runs = 61, 58, 66, 70, 64 }
                [pscustomobject]@{ Id = 'bk3'; Title = 'Backup mail'; Day = 2; Hour = 20; Machines = , 'SRV-MAIL01'; Runs = 44, 47, 0, 45, 52 }
                [pscustomobject]@{ Id = 'bk4'; Title = 'Backup databases'; Day = 3; Hour = 19; Machines = 'SRV-SQL01', 'SRV-SQL02'; Runs = 95, 88, 140, 91, 87 }
                [pscustomobject]@{ Id = 'bk5'; Title = 'Backup file servers'; Day = 4; Hour = 18; Machines = 'SRV-FS01', 'SRV-FS02'; Runs = 58, 66, 70, 64, 62 }
            )
            $monday = [datetime]'2026-12-14'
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
            New-UDEventCalendar -Events $events -View TimeGridWeek -Date '2026-12-14' -Locale en-GB -ScrollTime '15:00' `
                -Actions ([ordered]@{ open = 'Open in PSU' }) -OnAction { Show-UDToast -Message $EventData.action }
        }
    }
    @{ Section = 'EventCalendar'; Title = 'Moving, resizing and creating'; Text = 'Drag a booking to another time or room, pull its end, or select a free range to book it. On this page the calendar shows the $EventData the script would get.'; Code = {
            $rooms = 'Atlas', 'Boreal', 'Cirrus', 'Delta', 'Echo', 'Fjord' | ForEach-Object { [pscustomobject]@{ Id = $_; Title = $_ } }
            $day = [datetime]'2026-12-14'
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
            # six rooms need less than the default 640 px
            New-UDEventCalendar -Id 'rooms' -Events ($bookings | ConvertTo-UDEventCalendarData -Resource Room) -Resources $rooms -View ResourceTimelineDay `
                -Date '2026-12-14' -Locale en-GB -ScrollTime '08:00' -Height 420px -NoPanel -OnChange {
                    Show-UDToast -Message "$($EventData.title): $($EventData.start)"
                } -OnCreate {
                    Show-UDToast -Message "New booking in $($EventData.resourceId) at $($EventData.start)"
                } -OnDelete {
                    Show-UDToast -Message "Deleted $($EventData.id)"
                }
        }
    }
    @{ Section = 'EventCalendar'; Title = 'A calendar in your colours'; Text = 'Two type colours and smaller corners, set with -Style for this calendar only.'; Code = {
            $events = @(
                [pscustomobject]@{ Id = 1; Title = 'Release 4.2'; Start = [datetime]'2026-12-14T10:00'; End = [datetime]'2026-12-14T12:00'; Type = 'release' }
                [pscustomobject]@{ Id = 2; Title = 'Release 4.2.1'; Start = [datetime]'2026-12-16T14:00'; End = [datetime]'2026-12-16T15:30'; Type = 'release' }
                [pscustomobject]@{ Id = 3; Title = 'Code freeze'; Start = [datetime]'2026-12-17T08:00'; End = [datetime]'2026-12-17T18:00'; Type = 'freeze' }
                [pscustomobject]@{ Id = 4; Title = 'Code freeze'; Start = [datetime]'2026-12-18T08:00'; End = [datetime]'2026-12-18T18:00'; Type = 'freeze' }
            ) | ConvertTo-UDEventCalendarData
            New-UDEventCalendar -Events $events -View TimeGridWeek -Date '2026-12-14' -Locale en-GB -ScrollTime '08:00' -NoPanel `
                -Types ([ordered]@{ release = 'Release'; freeze = 'Code freeze' }) `
                -Style @{ '--psu-calendar-type-1' = '#7b1fa2'; '--psu-calendar-type-2' = '#00838f'; '--psu-calendar-radius' = '2px' }
        }
    }
    #endregion
)
