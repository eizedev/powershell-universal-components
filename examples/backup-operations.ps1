# Why did a backup fail last night? From a red number to the cause in four clicks.
# The data is made up, for the last 30 nights.
#
# Modules to install from the PowerShell Gallery:
# - PowerShellUniversal.Component.ECharts
# - PowerShellUniversal.Component.EventCalendar
# - PowerShellUniversal.Component.Media
# - PowerShellUniversal.Component.Pivot
# - PowerShellUniversal.Component.Tour
#
# How the parts work together:
# - A click on the key figure "Failed backups" starts the tour. Its second step waits for a click on the red bar.
# - A click on a bar opens a modal with the last 14 runs of that job. A click there fills PSU's own table below it.
# - The calendar shows the patch window that ran at the same time, and the pivot report whether that happens often.

$colors = [ordered]@{ Success = '#157554', '#31bf6a'; Warning = '#d97d00', '#fb8c00'; Failed = '#c62828', '#e53935' }
$en = [cultureinfo]::GetCultureInfo('en-GB')
$night = [datetime]::SpecifyKind((Get-Date).Date.AddDays(-1).AddHours(19), 'Unspecified')
$jobs = [ordered]@{
    'Databases'    = 'VM-SQL01', 'VM-SQL02', 'VM-SQL03'
    'Mail'         = 'VM-MAIL01', 'VM-MAIL02', 'VM-MAIL03'
    'ERP'          = 'VM-ERP01', 'VM-ERP02', 'VM-ERP03'
    'File servers' = 'VM-FILE01', 'VM-FILE02', 'VM-FILE03'
    'Web shop'     = 'VM-WEB01', 'VM-WEB02', 'VM-WEB03'
    'Branches'     = 'VM-OSLO01', 'VM-ROME01', 'VM-BERN01'
}
# From here to $last the script makes up the runs of 30 nights. With your own data, replace this part and $jobs above, and set $runs and $patches.
# Night, Start and End are [datetime], Night without a time. The first page shows the night in $night.
# A run needs the properties Night, VM, Job, Result (Success, Warning or Failed), Maintenance (Yes or No), Error, Minutes,
# GB, Retries, Start and End, a patch window VM, Start, End, Hit (it broke a backup) and Change (its number).
# The comparisons with earlier nights and the storage costs in the key figures are typed in as well.
# always the same random numbers, so the app looks the same after each start
$random = [System.Random]::new(7)
$errors = @{
    Yes = @(
        'VSS snapshot failed: the VM restarted during the backup'
        'Connection to the guest agent lost after 3 attempts'
        'Snapshot could not be removed: VM is shutting down'
        'Network connection closed by the VM'
    )
    No  = 'Not enough free space on the datastore', 'Backup proxy not available', 'File is locked by another process'
}
$patches = [System.Collections.Generic.List[object]]::new()
$runs = @(foreach ($back in 29..0) {
        $n = -1
        foreach ($job in $jobs.Keys) {
            $start = $night.AddDays(-$back).AddMinutes($random.Next(0, 40))
            foreach ($vm in $jobs[$job]) {
                $n++
                $lastFailure = $back -eq 0 -and $vm -eq 'VM-SQL02'
                # each VM is patched every ninth night, in the evening, so some windows meet a backup
                $patched = $lastFailure -or ($vm -eq 'VM-SQL03' -and $back -eq 8) -or ($back -gt 0 -and ($back + $n) % 9 -eq 4)
                $minutes = $random.Next(45, 80)
                $dice = $random.Next(100)
                $result = if ($lastFailure) { 'Failed' }
                elseif ($patched) { $dice -lt 45 ? 'Failed' : $dice -lt 60 ? 'Warning' : 'Success' }
                elseif ($back -gt 0 -and $dice -lt 1) { 'Failed' }
                else { $dice -lt 5 ? 'Warning' : 'Success' }
                # one more failure of the databases in the last two weeks, so the history has a second red bar
                if ($job -eq 'Databases' -and $back -in 1..13) {
                    $result = -not $patched ? 'Success' : $back -eq 8 ? 'Failed' : $back -gt 9 ? 'Warning' : 'Success'
                }
                $retries = @{ Success = 0; Warning = 1 + $n % 2; Failed = 2 + ($back + $n) % 2 }[$result]
                if ($lastFailure) { $retries = 3 }
                if ($result -eq 'Failed') { $minutes += 35 }
                $maintenance = $patched ? 'Yes' : 'No'
                $message = switch ($result) {
                    Failed { $lastFailure ? $errors.Yes[0] : $errors[$maintenance][($back + $n) % $errors[$maintenance].Count] }
                    Warning { 'Finished after a retry' }
                    default { '' }
                }
                [pscustomobject]@{
                    Night = $night.AddDays(-$back).Date; VM = $vm; Job = $job; Result = $result; Maintenance = $maintenance; Error = $message
                    Minutes = $minutes; GB = 120 + 37 * $n + $random.Next(0, 9); Retries = $retries; Start = $start; End = $start.AddMinutes($minutes)
                }
                if ($patched) {
                    $patches.Add([pscustomobject]@{
                            VM = $vm; Job = $job; Start = $start.AddMinutes(-20); End = $start.AddMinutes(100)
                            Hit = $result -eq 'Failed'; Change = 'CHG00{0}' -f (41872 - 7 * $back - $n)
                        })
                }
                $start = $start.AddMinutes($minutes + 6)
            }
        }
    })
$last = @($runs | Where-Object Night -EQ $night.Date)
$failed = @($last | Where-Object Result -EQ Failed).Count
$savedTB = ($last | Measure-Object GB -Sum).Sum / 1000
# one row per job and night: its worst result decides the colour
$jobRuns = @($runs | Group-Object Job, Night | ForEach-Object {
        $group = $_.Group
        $worst = 'Failed', 'Warning', 'Success' | Where-Object { $_ -in $group.Result } | Select-Object -First 1
        $first = $group[0].Start; $end = $group[-1].End
        [pscustomobject]@{
            Job = $group[0].Job; Night = $group[0].Night; Day = $group[0].Night.ToString('d MMM', $en); Result = $worst
            Minutes = [int]($end - $first).TotalMinutes
            Started = $first.ToString('HH:mm'); Ended = $end.ToString('HH:mm'); Retries = [int]($group | Measure-Object Retries -Sum).Sum
            Failed = @($group | Where-Object Result -EQ Failed).Count
        }
    })
$resources = @($jobs.Values | ForEach-Object { $_ } | ForEach-Object { [pscustomobject]@{ Id = $_; Title = $_ } })
$recent = $night.Date.AddDays(-9)
$events = @(
    foreach ($run in $runs | Where-Object Night -GE $recent) {
        [pscustomobject]@{
            Id = "b-$($run.VM)-$($run.Night.ToString('yyyyMMdd'))"; Title = "Backup $($run.VM)"; Start = $run.Start; End = $run.End
            Resource = $run.VM; Type = $run.Result.ToLower(); Subtitle = $run.Job; Row = $run
        }
    }
    foreach ($patch in $patches | Where-Object Start -GE $recent) {
        [pscustomobject]@{
            Id = "p-$($patch.VM)-$($patch.Start.ToString('yyyyMMdd'))"; Title = "Patch window $($patch.VM)"; Start = $patch.Start; End = $patch.End
            Resource = $patch.VM; Type = 'patch'; Subtitle = 'Team Windows'; Patch = $patch
        }
    }
) | ConvertTo-UDEventCalendarData -Resource Resource -Type Type -Subtitle Subtitle -Details {
    $row = $_
    if ($row.Row) {
        $details = [ordered]@{ Job = $row.Row.Job; 'Size (GB)' = $row.Row.GB; Retries = $row.Row.Retries }
        if ($row.Row.Error) { $details.Error = $row.Row.Error }
        if ($row.Row.Result -eq 'Failed' -and $row.Row.Maintenance -eq 'Yes') { $details.'At the same time' = "Patch window $($row.Row.VM)" }
        $details
    } else {
        $details = [ordered]@{
            Change = New-UDEventCalendarLink -Text $row.Patch.Change -Action "ticket:$($row.Patch.Change)"
            Plan   = 'Install updates', 'Restart the VM', 'Check the services'
        }
        if ($row.Patch.Hit) { $details.Conflict = "The restart interrupted the backup of $($row.Patch.VM)" }
        $details
    }
}

# Page 1: key figures, the backups of last night and the runs of one job. The two buttons lead to the other pages.
New-UDApp -Title 'IT operations' -Pages @(
    New-UDPage -Name 'Last night' -Url '/night' -DefaultHomePage -Content {
        New-UDNumberGroup -Content {
            New-UDNumber -Id 'saved' -Locale en-GB -Value ($last.Count - $failed) -Suffix "/ $($last.Count)" -Label 'VMs backed up' -Change -1 -ChangeText 'since the night before' `
                -Icon (New-UDIcon -Icon Server)
            New-UDNumber -Id 'failed' -Locale en-GB -Value $failed -Label 'Failed backups' -Change 1 -LowerIsBetter -ChangeText 'click to find out why' `
                -Icon (New-UDIcon -Icon Bell) -OnClick { Start-UDTour -Id 'why' }
            New-UDNumber -Id 'size' -Locale en-GB -Value $savedTB -Format 'number:1' -Suffix ' TB' -Label 'Saved last night' -Change 0.6 `
                -ChangeFormat 'number:1' -ChangeText 'TB more than last week' -Icon (New-UDIcon -Icon Database)
            New-UDNumber -Id 'cost' -Locale en-GB -Value 1843.2 -Format 'currency:EUR' -Label 'Storage costs this month' -Change -118.4 `
                -LowerIsBetter -ChangeText 'since last month' -Icon (New-UDIcon -Icon Coins)
        }
        New-UDElement -Tag div -Attributes @{ style = @{ height = '16px' } }
        New-UDElement -Tag div -Id 'jobs' -Content {
            New-UDCard -Title 'Which backups ran last night?' -Content {
                New-UDEChart -Id 'night' -Data $last -Type gantt -X Job -Start Start -End End -GroupBy Result -Value VM -ColorMap $colors `
                    -Height '520px' -TooltipColumns 'VM', 'Result', 'Minutes', 'Retries', 'Error' -OnClick {
                    $name = $EventData.row.Job
                    $history = @($jobRuns | Where-Object Job -EQ $name | Select-Object -Last 14)
                    $Session:Run = $history[-1].Day
                    Show-UDModal -FullWidth -MaxWidth lg -Header { New-UDTypography -Variant h6 -Text "Backup job: $name" } -Content {
                        New-UDEChart -Id 'history' -Data $history -Type bar -X Day -Y Minutes -GroupBy Result -Stacked -ColorMap $colors `
                            -YTitle 'Minutes' -Zoom None -NoToolbar -Height '260px' `
                            -TooltipColumns 'Result', 'Started', 'Ended', 'Minutes', 'Retries', 'Failed VMs=Failed' -OnClick {
                            $Session:Run = $EventData.row.Day
                            Sync-UDElement -Id 'vms'
                        }
                        New-UDDynamic -Id 'vms' -Content {
                            $run = $jobRuns | Where-Object { $_.Job -eq $name -and $_.Day -eq $Session:Run } | Select-Object -First 1
                            New-UDTypography -Variant subtitle1 `
                                -Text "Run of $($run.Day): $($run.Started) to $($run.Ended), $($run.Minutes) minutes, $($run.Retries) retries"
                            $ofRun = $runs | Where-Object { $_.Job -eq $name -and $_.Night -eq $run.Night }
                            $rows = @($ofRun | Select-Object VM, Result, Error, GB, Minutes)
                            New-UDTable -Id 'vmtable' -Data $rows -Columns @(
                                New-UDTableColumn -Property VM -Title 'VM'
                                New-UDTableColumn -Property Result -Title 'Status' -Render {
                                    New-UDChip -Id "state-$($EventData.VM)" -Label $EventData.Result `
                                        -Style @{ backgroundColor = $colors[$EventData.Result][0]; color = $(if ($EventData.Result -eq 'Warning') { '#1f2430' } else { '#fff' }) }
                                }
                                New-UDTableColumn -Property Error -Title 'What went wrong?'
                                New-UDTableColumn -Property GB -Title 'Size (GB)'
                                New-UDTableColumn -Property Minutes -Title 'Minutes'
                            )
                        }
                    } -Footer {
                        New-UDButton -Text 'Close' -Variant text -OnClick { Hide-UDModal }
                        New-UDButton -Text 'Was there maintenance?' -OnClick { Invoke-UDRedirect -Url '/calendar'; Hide-UDModal }
                    }
                }
            }
        }
        New-UDTour -Id 'why' -Storage None -Steps @(
            New-UDTourStep -Title "$failed of $($last.Count) backups failed" -Text 'The chart below shows which VM it was.' -Element '#failed'
            New-UDTourStep -Title 'Which VM failed?' -Text 'Each bar is the backup of one VM. Red means failed.' -Element '#jobs' -Side Top `
                -Align End -Interaction Element -Instruction 'Click the red bar' -AdvanceOn Click
        )
    }
    # Page 2: backups and patch windows of the same evening, one row per VM
    New-UDPage -Name 'Calendar' -Url '/calendar' -Content {
        $look = @{
            '--psu-calendar-event-tint' = '28%'
            '--psu-calendar-type-1' = '#157554'; '--psu-calendar-type-2' = '#d97d00'; '--psu-calendar-type-3' = '#e53935'; '--psu-calendar-type-4' = '#1976d2'
        }
        New-UDEventCalendar -Id 'calendar' -Locale en-GB -Events $events -Resources $resources -View ResourceTimelineDay -Date $night `
            -ScrollTime '18:00' -Height '710px' -Style $look `
            -Types ([ordered]@{ success = 'Success'; warning = 'Warning'; failed = 'Failed'; patch = 'Maintenance' }) -Search -TypeFilter `
            -Export Xlsx, Ics -ExportFileName 'operations' -OnAction {
            Show-UDModal -Header { New-UDTypography -Variant h6 -Text ($EventData.action -replace '^ticket:') } `
                -Content { New-UDTypography -Text 'Your ticket system would show this change here.' }
        }
        New-UDElement -Tag div -Attributes @{ style = @{ height = '12px' } }
        New-UDButton -Text 'Does this happen often?' -OnClick { Invoke-UDRedirect -Url '/month' }
    }
    # Page 3: 30 nights as a pivot report. Readers drag "During maintenance" to the rows themselves.
    New-UDPage -Name 'Month' -Url '/month' -Content {
        $report = @($runs | Select-Object Night, VM, Error, Result, @{ n = 'During maintenance'; e = { $_.Maintenance } }, Job, Minutes, GB, Retries)
        New-UDPivotReport -Id 'month' -Data $report -Label 'Do backups fail during maintenance?' -SourceName 'Backups' -Locale 'en-GB' `
            -FieldList Open -View @{
            cols = @('Result'); display = 'both'
            chart = @{ type = 'bar'; stacked = $true; colors = @($colors.GetEnumerator() | ForEach-Object { @{ name = $_.Key; color = $_.Value[0] } }) }
            values = @(@{ field = 'VM'; agg = 'count'; label = 'Backups'; showAs = @{ type = 'percentOfRowTotal' }; format = 'percent:0' })
        }
    }
)
