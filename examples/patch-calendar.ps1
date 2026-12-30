# Can we patch on Saturday? Backups, patches and changes in one calendar, one row per server.
# The data is made up, around 16 January 2027.
#
# Modules to install from the PowerShell Gallery:
# - PowerShellUniversal.Component.EventCalendar
#
# How the parts work together:
# - ConvertTo-UDEventCalendarData turns any list of objects into events. -Details fills the panel after a click,
#   here with the length of the last eight runs.
# - Drag a patch window away from a backup: -OnChange gets the new time, and PowerShell can save it.

$monday = [datetime]'2027-01-11'
$servers = 'srv-app07', 'srv-app08', 'srv-file01', 'srv-mail01', 'srv-sql01', 'srv-sql02', 'srv-web01', 'srv-web02' |
    ForEach-Object { [pscustomobject]@{ Id = $_; Title = $_ } }

# Day counts from that Monday, so 5 is the Saturday
$work = @'
Title,Type,Server,Day,From,Hours,Owner
Deployment,change,srv-web01,1,13,5,Web team
Deployment,change,srv-web02,2,13,5,Web team
New disks,change,srv-file01,3,9,8,Storage team
Patches,patch,srv-app07,5,9,4,Server team
Patches,patch,srv-mail01,5,13,4,Server team
New certificates,change,srv-web02,5,10,4,Web team
New switch,change,srv-file01,5,16,4,Network team
Patches,patch,srv-sql01,5,9,6,Server team
Patches,patch,srv-app08,-10,15,4,Server team
Deployment,change,srv-web01,-6,15,4,Server team
Patches,patch,srv-file01,-5,15,4,Server team
Patches,patch,srv-sql02,-2,15,4,Server team
Deployment,change,srv-web02,9,15,4,Server team
Patches,patch,srv-web01,12,15,4,Server team
Patches,patch,srv-web02,12,15,4,Server team
New release,change,srv-app07,16,15,4,Server team
Patches,patch,srv-sql02,19,15,4,Server team
'@ | ConvertFrom-Csv
$plan = @(
    # every server has its backup at night, the two databases a full one on the Saturday
    foreach ($server in $servers.Id) {
        foreach ($day in -14..20) {
            $full = $server -like 'srv-sql*' -and $day -eq 5
            $start = $monday.AddDays($day).AddHours($full ? 6 : 1 + $servers.Id.IndexOf($server) % 3)
            $minutes = $full ? 480 : 240
            [pscustomobject]@{
                Id = "backup-$server-$day"; Title = $full ? 'Full backup' : 'Backup'; Type = 'backup'; Server = $server
                Start = $start; End = $start.AddMinutes($minutes); Minutes = $minutes; Owner = 'Backup team'
            }
        }
    }
    foreach ($entry in $work) {
        $start = $monday.AddDays([int]$entry.Day).AddHours([int]$entry.From)
        [pscustomobject]@{
            Id = "$($entry.Type)-$($entry.Server)-$($entry.Day)"; Title = $entry.Title; Type = $entry.Type; Server = $entry.Server
            Start = $start; End = $start.AddHours([int]$entry.Hours); Owner = $entry.Owner
        }
    }
)
$saturday = $monday.AddDays(5)
$events = $plan | ConvertTo-UDEventCalendarData -Resource Server -Subtitle Owner -Details {
    if ($_.Type -eq 'backup') {
        $minutes = [int]$_.Minutes
        $start = [datetime]$_.Start
        # minutes more or less than planned
        $difference = 12, -9, 21, 4, -14, 160, 8, 15
        $runs = foreach ($back in 8..1) {
            [pscustomobject]@{
                Label = $start.AddDays(-7 * $back).ToString('d MMM', [cultureinfo]'en-GB'); Value = $minutes + $difference[$back - 1]; Failed = $false
            }
        }
        [ordered]@{ 'How long did the last runs take?' = New-UDEventCalendarHistory -Runs $runs -Planned $minutes -Unit min }
    }
    else { [ordered]@{ Restart = 'Yes, once at the end' } }
}
$types = [ordered]@{ backup = 'Backup'; patch = 'Patches'; change = 'Change' }
New-UDApp -Title 'Operations calendar' -Pages @(
    New-UDPage -Name 'Operations calendar' -Url '/plan' -DefaultHomePage -Content {
        New-UDElement -Tag div -Attributes @{ style = @{ padding = '16px 8px' } } -Content {
            New-UDEventCalendar -Id 'plan' -Events $events -Resources $servers `
                -View ResourceTimelineDay -Views ResourceTimelineDay, DayGridMonth `
                -SlotDuration '03:00' -Types $types -TypeFilter -Export Ics, Csv, Xlsx `
                -Date $saturday -Locale en-GB -Height 720px -OnChange {
                # This example only shows a message. Save the new time here, once you have checked that this reader may move the event.
                # The values come from the browser: pass them to a database as parameters, never as part of the query.
                $start = ([datetime]$EventData.start).ToString('dddd HH:mm', [cultureinfo]'en-GB')
                $entry = $plan | Where-Object Id -EQ $EventData.id
                Show-UDToast -Message "Saved: $($entry.Title.ToLower()) for $($entry.Server), $start" -Duration 5000 -Position bottomLeft
            }
        }
    }
)
