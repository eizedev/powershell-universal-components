# Quick start: a week of generated maintenance windows on three rings, no database or API needed.
# Deploy as an app's script.
New-UDApp -Title 'Maintenance' -Content {
    # wall-clock dates (no time zone): every reader sees them as written
    $today = [datetime]::SpecifyKind((Get-Date).Date, 'Unspecified')
    $monday = $today.AddDays(-(([int]$today.DayOfWeek + 6) % 7))
    $rings = 'Ring 0', 'Ring 1', 'Ring 2' | ForEach-Object { [pscustomobject]@{ Id = $_; Title = $_; Group = 'Servers' } }
    $rows = for ($i = 0; $i -lt 3; $i++) {
        [pscustomobject]@{
            Id    = "patch-$i"
            Title = "Patch window $i"
            Start = $monday.AddDays($i + 1).AddHours(22)
            End   = $monday.AddDays($i + 2).AddHours(1)
            Ring  = "Ring $i"
            Kind  = 'patch'
            Owner = 'Team Windows'
        }
        [pscustomobject]@{
            Id    = "backup-$i"
            Title = 'Full backup'
            Start = $monday.AddDays($i + 4).AddHours(1)
            End   = $monday.AddDays($i + 4).AddHours(4)
            Ring  = "Ring $i"
            Kind  = 'backup'
            Owner = 'Team Storage'
        }
    }
    $events = $rows | ConvertTo-UDEventCalendarData -Resource Ring -Type Kind -Details {
        [ordered]@{ Owner = $_.Owner; Runs = New-UDEventCalendarHistory -Planned 180 -Runs 150, 170, 215 -Unit min }
    }
    $calendar = @{
        Events = $events; Resources = $rings; View = 'ResourceTimelineWeek'
        Types  = [ordered]@{ patch = 'Patch window'; backup = 'Backup' }
        Search = $true; TypeFilter = $true; Export = 'Csv', 'Ics'; Height = '520px'
    }
    New-UDEventCalendar @calendar -OnEventClick {
        Show-UDToast -Message "$($EventData.title): $($EventData.start)"
    }
}
