# Three charts that say more than their bars and slices, with generated data. Deploy as an app's script; the
# The start page's screenshots assets/screenshot-highlights-*.png and screenshot-job-details-*.png show this app.
# the label of the average at the start of its line, where the bars are lower
$labelAtStart = @{ series = @(@{ markLine = @{ label = @{ position = 'insideStartTop' } } }) }
$colors = @{ Success = '#157554', '#31bf6a'; Warning = '#d97d00', '#fb8c00'; Failed = '#c62828', '#e53935' }
New-UDApp -Title 'Backup operations' -Content {
    $random = [System.Random]::new(11)
    $night = (Get-Date).Date.AddDays(-1).AddHours(21)
    $jobs = foreach ($server in 'ERP', 'File shares', 'Mail', 'SQL', 'VMs Berlin', 'VMs Paris', 'Web shop') {
        $start = $night.AddMinutes($random.Next(0, 60))
        foreach ($job in 'Full', 'Log', 'Copy to S3') {
            $minutes = if ($job -eq 'Log') { $random.Next(25, 45) } else { $random.Next(70, 150) }
            $result = if ($server -eq 'SQL' -and $job -eq 'Full') { 'Failed' } elseif ($random.Next(6) -eq 0) { 'Warning' } else { 'Success' }
            [pscustomobject]@{ Server = $server; Job = $job; Start = $start; End = $start.AddMinutes($minutes); Minutes = $minutes; Result = $result }
            $start = $start.AddMinutes($minutes + $random.Next(5, 25))
        }
    }
    New-UDCard -Title 'Which backup needs attention? Click a job for its last runs' -Content {
        New-UDEChart -Data $jobs -Type gantt -X Server -Start Start -End End -GroupBy Result -Value Job -ColorMap $colors -Height 380px -OnClick {
            # the click comes from the browser: take the job from the server's own list
            $job = $jobs | Where-Object { $_.Server -eq $EventData.row.Server -and $_.Job -eq $EventData.row.Job } | Select-Object -First 1
            if (-not $job) { return }
            $minutes = [int]$job.Minutes
            # the runs of the last 15 nights, made up from the length of this one
            $shares = 74, 76, 75, 63, 79, 77, 82, 80, 85, 81, 88, 86, 91, 89, 100
            $runs = 0..14 | ForEach-Object {
                [pscustomobject]@{ Night = (Get-Date).Date.AddDays($_ - 15); Minutes = [math]::Round($minutes * $shares[$_] / 100) }
            }
            Show-UDModal -FullWidth -MaxWidth md -Header { New-UDTypography -Variant h6 -Text "$($job.Server): $($job.Job)" } -Content {
                New-UDAlert -Severity @{ Success = 'success'; Warning = 'warning'; Failed = 'error' }["$($job.Result)"] -Text "$($job.Result) after $minutes minutes"
                New-UDEChart -Data $runs -Type bar -X Night -Y Minutes -Format 'number:0' -YTitle 'Minutes' -Zoom None -MarkLine average -MarkPoint max, min -Trend Linear -Options $labelAtStart -Height 320px
            }
        }
    }
    New-UDGrid -Container -Spacing 2 -Content {
        New-UDGrid -Item -ExtraSmallSize 12 -MediumSize 7 -Content {
            New-UDCard -Title 'Does the backup grow? Average, trend, highest and lowest month' -Content {
                $terabytes = 44, 46, 41, 49, 52, 47, 55, 58, 54, 63, 61, 67
                $months = 0..11 | ForEach-Object { [pscustomobject]@{ Month = [cultureinfo]::InvariantCulture.DateTimeFormat.GetAbbreviatedMonthName($_ + 1); TB = $terabytes[$_] } }
                New-UDEChart -Data $months -Type bar -X Month -Y TB -MarkLine average -MarkPoint max, min -Trend Linear -Format 'number:0' -YTitle 'TB' -Options $labelAtStart -Height 340px
            }
        }
        New-UDGrid -Item -ExtraSmallSize 12 -MediumSize 5 -Content {
            New-UDCard -Title 'What takes the space?' -Content {
                $shares = [ordered]@{ 'Virtual machines' = 28; 'File shares' = 17; Databases = 12; Mail = 7; Other = 3 }
                $rows = $shares.GetEnumerator() | ForEach-Object { [pscustomobject]@{ Kind = $_.Key; TB = $_.Value } }
                New-UDEChart -Data $rows -Type donut -X Kind -Y TB -Height 340px
            }
        }
    }
}
