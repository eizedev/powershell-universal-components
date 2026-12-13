<#
    Examples of the event calendar pages (docs/eventcalendar/), in the format of examples.ps1: Build-Site.ps1
    runs each block with the real New-UDEventCalendar. The dates are fixed, so every build draws the same week.
#>

@(
    #region EventCalendar
    @{ Section = 'EventCalendar'; Title = 'A week of maintenance windows'; Text = 'Patch windows and backups on a resource timeline, grouped by ring. A click opens the panel with the details; search, the type filter and the export buttons work on what the reader sees.'; Code = {
            $rings = @(
                [pscustomobject]@{ Id = 'ring0'; Title = 'Ring 0 - Pilot'; Group = 'Patching' }
                [pscustomobject]@{ Id = 'ring1'; Title = 'Ring 1 - Servers'; Group = 'Patching' }
                [pscustomobject]@{ Id = 'backup'; Title = 'Backup jobs'; Group = 'Backup' }
            )
            $monday = [datetime]'2026-12-14'
            $windows = @(
                [pscustomobject]@{ Id = 'p0'; Title = 'Patch window Ring 0'; Start = $monday.AddDays(1).AddHours(20); End = $monday.AddDays(1).AddHours(23); Ring = 'ring0'; Kind = 'patch'; Owner = 'Team Windows' }
                [pscustomobject]@{ Id = 'p1'; Title = 'Patch window Ring 1'; Start = $monday.AddDays(3).AddHours(22); End = $monday.AddDays(4).AddHours(2); Ring = 'ring1'; Kind = 'patch'; Owner = 'Team Windows' }
                foreach ($day in 0..6) { [pscustomobject]@{ Id = "b$day"; Title = 'Full backup'; Start = $monday.AddDays($day).AddHours(1); End = $monday.AddDays($day).AddHours(4); Ring = 'backup'; Kind = 'backup'; Owner = 'Team Storage' } }
            )
            $events = $windows | ConvertTo-UDEventCalendarData -Resource Ring -Type Kind -Subtitle Owner -Details { [ordered]@{ Owner = $_.Owner } }
            New-UDEventCalendar -Events $events -Resources $rings -View ResourceTimelineWeek -Date $monday -Locale en-GB -ScrollTime '18:00' -Height 420px `
                -Types ([ordered]@{ patch = 'Patch window'; backup = 'Backup' }) -Search -TypeFilter -Export Csv, Ics -OnEventClick { Show-UDToast -Message $EventData.title }
        }
    }
    @{ Section = 'EventCalendar'; Title = 'All-day events on a month'; Text = 'Vacations and on-call duty as all-day events: -AllDay names the column that says so, and End is the day after the last day. The month shows them as bars across the days.'; Code = {
            $absences = @(
                [pscustomobject]@{ Id = 1; Title = 'Vacation Anna'; Start = '2026-12-07'; End = '2026-12-12'; AllDay = $true; Type = 'vacation' }
                [pscustomobject]@{ Id = 2; Title = 'On call Ben'; Start = '2026-12-14'; End = '2026-12-21'; AllDay = $true; Type = 'oncall' }
                [pscustomobject]@{ Id = 3; Title = 'Vacation Dana'; Start = '2026-12-21'; End = '2027-01-02'; AllDay = $true; Type = 'vacation' }
            )
            New-UDEventCalendar -Events ($absences | ConvertTo-UDEventCalendarData -AllDay AllDay) -View DayGridMonth -Date '2026-12-01' -Locale en-GB -Height 460px `
                -Types ([ordered]@{ vacation = 'Vacation'; oncall = 'On call' })
        }
    }
    @{ Section = 'EventCalendar'; Title = 'A detail panel built from data'; Text = 'Each key of -Details is a label, each value one block: a field, a numbered list, links, a small table, run history. Machines are action links: a click sends the action to -OnAction.'; Code = {
            $job = [pscustomobject]@{ Id = 'bk1'; Title = 'Backup databases'; Start = [datetime]'2026-12-15T23:00'; End = [datetime]'2026-12-16T00:30'; Type = 'backup' }
            $events = $job | ConvertTo-UDEventCalendarData -Details {
                [ordered]@{
                    Ticket   = New-UDEventCalendarLink -Text 'CHG0041872' -Url '/ops/changes/CHG0041872'
                    Owner    = 'Team Storage'
                    Plan     = 'Quiesce the databases', 'Snapshot', 'Copy to the repository'
                    Machines = 'SRV-SQL01', 'SRV-SQL02' | ForEach-Object { New-UDEventCalendarLink -Text $_ -Action "machine:$_" }
                    VMs      = New-UDEventCalendarTable -Data @([pscustomobject]@{ VM = 'VM-SQL01'; GB = 840 }, [pscustomobject]@{ VM = 'VM-SQL02'; GB = 830 })
                    Runs     = New-UDEventCalendarHistory -Runs 82, 95, 88, 140, 91 -Planned 90 -Unit min
                }
            }
            New-UDEventCalendar -Events $events -View TimeGridWeek -Date '2026-12-14' -Locale en-GB -ScrollTime '20:00' -Height 520px `
                -Actions ([ordered]@{ open = 'Open in PSU' }) -OnAction { Show-UDToast -Message $EventData.action }
        }
    }
    @{ Section = 'EventCalendar'; Title = 'Moving, resizing and creating'; Text = 'Each handler switches its editing on and reports what the reader did; the script saves it and can send the stored state back with Set-UDEventCalendarData. On this page the calendar shows the $EventData the script would get.'; Code = {
            $rooms = 'Atlas', 'Boreal' | ForEach-Object { [pscustomobject]@{ Id = $_; Title = $_ } }
            $bookings = @([pscustomobject]@{ Id = 'b1'; Title = 'Ops meeting'; Start = [datetime]'2026-12-14T09:00'; End = [datetime]'2026-12-14T10:00'; Room = 'Atlas' })
            New-UDEventCalendar -Id 'rooms' -Events ($bookings | ConvertTo-UDEventCalendarData -Resource Room) -Resources $rooms -View ResourceTimelineDay `
                -Date '2026-12-14' -Locale en-GB -ScrollTime '08:00' -Height 260px -OnChange {
                    Show-UDToast -Message "$($EventData.title): $($EventData.start)"
                } -OnCreate {
                    Show-UDToast -Message "New booking in $($EventData.resourceId) at $($EventData.start)"
                } -OnDelete {
                    Show-UDToast -Message "Deleted $($EventData.id)"
                }
        }
    }
    @{ Section = 'EventCalendar'; Title = 'A calendar in your colours'; Text = '-Style sets the --psu-calendar-* properties for one calendar; an app stylesheet sets them for all.'; Code = {
            $events = @(
                [pscustomobject]@{ Id = 1; Title = 'Release'; Start = [datetime]'2026-12-15T10:00'; End = [datetime]'2026-12-15T12:00'; Type = 'release' }
                [pscustomobject]@{ Id = 2; Title = 'Freeze'; Start = [datetime]'2026-12-17T08:00'; End = [datetime]'2026-12-17T18:00'; Type = 'freeze' }
            ) | ConvertTo-UDEventCalendarData
            New-UDEventCalendar -Events $events -View TimeGridWeek -Date '2026-12-14' -Locale en-GB -ScrollTime '08:00' -Height 380px -NoPanel `
                -Types ([ordered]@{ release = 'Release'; freeze = 'Code freeze' }) `
                -Style @{ '--psu-calendar-type-1' = '#7b1fa2'; '--psu-calendar-type-2' = '#00838f'; '--psu-calendar-radius' = '2px' }
        }
    }
    #endregion
)
