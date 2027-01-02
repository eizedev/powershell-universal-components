<#
    Examples of the documentation site. Each one is shown as its code and as the chart that code
    produces: Build-Site.ps1 runs the script block with the real New-UDEChart. Keep every block
    self-contained (it creates or fetches its own data), so readers can copy it into an app as it is.

    Keys: Section, Title (the id of the page snippet), Text (above the example), Code; App (a title:
    the page also shows the code as a whole app script) and Source (a line under it, for the
    attribution of public data). Public data comes from Invoke-RestMethod, answered at build time from
    the snapshots in data/ (data/SOURCES.md).
#>

# the attribution endoflife.date's licence asks for, under every example with its data
$endoflife = 'Release data by [endoflife.date](https://endoflife.date/), MIT licence, Copyright 2020 endoflife.date contributors; on this page a snapshot ([date, sources and licence](https://github.com/eizedev/powershell-universal-components/blob/HEAD/docs/site/data/SOURCES.md)).'
# the attribution Open-Meteo's licence asks for, under every example with its weather data
$openMeteo = 'Weather data by [Open-Meteo.com](https://open-meteo.com/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); changed: daily values mapped to rows. Contains modified Copernicus Climate Change Service information 2026; neither the European Commission nor ECMWF is responsible for any use that may be made of the Copernicus information or data it contains; on this page a snapshot ([sources and licences](https://github.com/eizedev/powershell-universal-components/blob/HEAD/docs/site/data/SOURCES.md)).'

@(
    #region Start
    @{ Section = 'First charts'; Title = 'A bar chart from any PowerShell objects'; Text = 'Name the columns; the chart picks a category axis for text and a value axis for numbers.'; Code = {
            $sales = 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun' | ForEach-Object -Begin { $i = 0 } -Process {
                $i++; [pscustomobject]@{ Month = $_; Online = 100 + 12 * $i; Store = 160 - 5 * $i }
            }
            New-UDEChart -Data $sales -Type bar -X Month -Y Online, Store -Height 320px
        }
    }
    @{ Section = 'First charts'; Title = 'Long data: one series per group'; Text = '-GroupBy splits rows into series, in natural order (P1, P2 ... P10).'; Code = {
            $tickets = foreach ($team in 'Service Desk', 'Network', 'Server') {
                foreach ($p in 'P1', 'P2', 'P3') { [pscustomobject]@{ Team = $team; Priority = $p; Tickets = 10 * $team.Length + 7 * [int]$p.Substring(1) } }
            }
            New-UDEChart -Data $tickets -Type bar -X Team -Y Tickets -GroupBy Priority -Stacked -DataLabels -Height 320px
        }
    }
    #endregion

    #region Bars
    @{ Section = 'Bars'; Title = 'Horizontal and sorted'; Text = 'Sort in PowerShell; -Horizontal turns the bars.'; Code = {
            $vms = 'Windows Server 2025', 'Windows Server 2022', 'Ubuntu 24.04', 'RHEL 9', 'Debian 12', 'SLES 15' | ForEach-Object -Begin { $n = 0 } -Process { $n++; [pscustomobject]@{ OS = $_; VMs = 40 * $n + 3 * $_.Length } }
            New-UDEChart -Data ($vms | Sort-Object VMs) -Type bar -Horizontal -X OS -Y VMs -DataLabels -Height 320px
        }
    }
    @{ Section = 'Bars'; Title = 'Shares of 100 % per category'; Text = '-Normalize stacks to 100 %; the tooltip shows share and original value.'; Code = {
            $mix = foreach ($q in 'Q1', 'Q2', 'Q3', 'Q4') {
                $n = [int]$q.Substring(1); [pscustomobject]@{ Quarter = $q; Mail = 120 - 10 * $n; Phone = 80; Portal = 60 + 25 * $n }
            }
            New-UDEChart -Data $mix -Type bar -X Quarter -Y Mail, Phone, Portal -Normalize -DataLabels -Height 320px
        }
    }
    @{ Section = 'Bars'; Title = 'Negative values'; Text = '-NegativeColor marks losses.'; Code = {
            $result = 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun' | ForEach-Object -Begin { $i = 0 } -Process { $i++; [pscustomobject]@{ Month = $_; Result = [math]::Round(40 * [math]::Sin($i)) } }
            New-UDEChart -Data $result -Type bar -X Month -Y Result -NegativeColor '#e53935' -Format 'currency:EUR' -Height 300px
        }
    }
    @{ Section = 'Bars'; Title = 'The few causes behind most tickets'; Text = '-Type pareto counts the rows per cause with -Aggregate Count, sorts the bars and draws the cumulative share; the causes after the one that reaches 80 % are dimmed.'; Code = {
            $counts = @{ Network = 48; Password = 35; Printer = 22; Licence = 12; Disk = 9; VPN = 6; Other = 4 }
            $tickets = foreach ($cause in $counts.Keys) { 1..$counts[$cause] | ForEach-Object { [pscustomobject]@{ Ticket = '{0}-{1}' -f $cause, $_; Cause = $cause } } }
            New-UDEChart -Data $tickets -Type pareto -X Cause -Aggregate Count -ParetoThreshold 80 -Height 340px
        }
    }
    @{ Section = 'Bars'; Title = 'A Pareto chart in a style of its own'; Text = '-ParetoStyle draws the share line of this chart in orange, the reference line red and dotted, and dims the bars after it further.'; Code = {
            $minutes = [ordered]@{ Storage = 340; Network = 210; Power = 95; Patching = 80; DNS = 45; Certificates = 30; Other = 20 }
            $downtime = foreach ($cause in $minutes.Keys) { [pscustomobject]@{ Cause = $cause; Minutes = $minutes[$cause] } }
            New-UDEChart -Data $downtime -Type pareto -X Cause -Y Minutes -ParetoStyle @{ LineColor = '#d97d00'; ThresholdColor = '#e53935'; ThresholdDash = 'dotted'; DimOpacity = 0.3 } -Height 340px
        }
    }
    #endregion

    #region Lines and time
    @{ Section = 'Lines and time'; Title = 'Time axis with zoom and a reference line'; Text = 'Dates become a time axis; the wheel zooms, the slider below shows the whole range.'; Code = {
            $rng = [System.Random]::new(4)
            $latency = foreach ($m in 0..287) { [pscustomobject]@{ Time = ([datetime]'2026-11-03').AddMinutes(5 * $m); Ms = [math]::Round(90 + 30 * [math]::Sin($m / 20) + $rng.Next(0, 20)) } }
            New-UDEChart -Data $latency -Type area -X Time -Y Ms -MarkLine @{ value = 150; name = 'SLA'; color = '#e53935' } -Thresholds @{ value = 150; color = '#157554' }, @{ value = 100000; color = '#e53935' } -Height 320px
        }
    }
    @{ Section = 'Lines and time'; Title = 'Temperature of six cities'; Source = $openMeteo; Text = 'Daily weather from the Open-Meteo archive, one answer per city. Each day counts for the first of its month, and -Aggregate Avg combines the days of a month into its mean.'; Code = {
            $cities = 'Berlin', 'London', 'Madrid', 'New York', 'Tokyo', 'Sydney'
            $answers = Invoke-RestMethod 'https://archive-api.open-meteo.com/v1/archive?latitude=52.52,51.51,40.42,40.71,35.69,-33.87&longitude=13.41,-0.13,-3.70,-74.01,139.69,151.21&start_date=2024-01-01&end_date=2025-12-31&daily=temperature_2m_max,temperature_2m_min,temperature_2m_mean,precipitation_sum,sunshine_duration&timezone=auto'
            $days = for ($c = 0; $c -lt $cities.Count; $c++) {
                $daily = $answers[$c].daily
                for ($d = 0; $d -lt $daily.time.Count; $d++) {
                    [pscustomobject]@{ City = $cities[$c]; Month = [datetime]($daily.time[$d].Substring(0, 7) + '-01'); Temperature = $daily.temperature_2m_mean[$d] }
                }
            }
            New-UDEChart -Data $days -Type line -X Month -Y Temperature -GroupBy City -Aggregate Avg -Smooth -Format 'number:1' -YTitle 'Celsius' -Height 380px
        }
    }
    @{ Section = 'Lines and time'; Title = 'Trend to a limit: when is the datastore full?'; Text = '-Trend Linear with -TrendTarget continues the least-squares line and marks the date.'; Code = {
            $fill = 0..59 | ForEach-Object { [pscustomobject]@{ Day = ([datetime]'2026-09-01').AddDays($_); Used = [math]::Round(60 + 0.42 * $_ + [math]::Sin($_) * 1.5, 1) } }
            New-UDEChart -Data $fill -Type line -X Day -Y Used -Format 'percent100:0' -Trend Linear -TrendTarget 100 -YMax 105 -Height 320px
        }
    }
    @{ Section = 'Lines and time'; Title = 'Weekly rhythm smoothed: a 7-point average'; Text = '-Trend MovingAverage -TrendWindow 7 averages each day with the six before it, so the weekend dips even out.'; Code = {
            $logins = 0..83 | ForEach-Object { $date = ([datetime]'2026-08-03').AddDays($_); [pscustomobject]@{ Day = $date; Logins = [math]::Round(400 + 2.5 * $_ - 180 * [int]($date.DayOfWeek -in 'Saturday', 'Sunday') + 40 * [math]::Sin($_ * 1.7)) } }
            New-UDEChart -Data $logins -Type line -X Day -Y Logins -Trend MovingAverage -TrendWindow 7 -Format 'number:0' -Height 320px
        }
    }
    @{ Section = 'Lines and time'; Title = 'Moving averages in a style of their own'; Text = '-TrendStyle draws every trend line of this chart dotted and 3 px wide; each average keeps the colour of its series.'; Code = {
            $logins = 0..55 | ForEach-Object {
                $date = ([datetime]'2026-08-03').AddDays($_); $weekend = [int]($date.DayOfWeek -in 'Saturday', 'Sunday')
                [pscustomobject]@{ Day = $date; Windows = [math]::Round(420 + 2 * $_ - 200 * $weekend + 30 * [math]::Sin($_ * 1.3)); Linux = [math]::Round(180 + $_ - 60 * $weekend + 20 * [math]::Cos($_ * 0.9)) }
            }
            New-UDEChart -Data $logins -Type line -X Day -Y Windows, Linux -Trend MovingAverage -TrendWindow 7 -TrendStyle @{ Width = 3; Dash = 'dotted' } -Height 320px
        }
    }
    @{ Section = 'Lines and time'; Title = 'Business hours only'; Text = 'New-UDEChartTimeBreak cuts nights and weekends out of the time axis.'; Code = {
            $from = [datetime]'2026-11-02'; $to = $from.AddDays(5)
            $samples = for ($t = $from; $t -lt $to; $t = $t.AddMinutes(30)) { if ($t.Hour -ge 7 -and $t.Hour -lt 19) { [pscustomobject]@{ Time = $t; Calls = 20 + 15 * [math]::Sin(($t.Hour - 7) / 2) } } }
            New-UDEChart -Data $samples -Type line -X Time -Y Calls -Breaks (New-UDEChartTimeBreak -From $from -To $to -DayStart '07:00' -DayEnd '19:00') -Height 300px
        }
    }
    @{ Section = 'Lines and time'; Title = 'Pins on single values'; Text = '-MarkPoint max, min pins the extremes of every series.'; Code = {
            $weeks = 1..12 | ForEach-Object { [pscustomobject]@{ Week = 'W{0:00}' -f (34 + $_); Windows = 20 + 9 * [math]::Sin($_); Linux = 12 + 6 * [math]::Cos($_ / 2) } }
            New-UDEChart -Data $weeks -Type line -X Week -Y Windows, Linux -MarkPoint max, min -Format 'number:0' -Height 320px
        }
    }
    @{ Section = 'Lines and time'; Title = 'Values that change in steps'; Text = '-Type step holds each value until the next one: licences bought in blocks against the licences in use.'; Code = {
            $licences = 0..11 | ForEach-Object {
                $purchased = 200 + 50 * [int]($_ -ge 3) + 100 * [int]($_ -ge 8)
                [pscustomobject]@{ Month = ([datetime]'2026-01-01').AddMonths($_); Purchased = $purchased; 'In use' = [math]::Min($purchased, 170 + 14 * $_) }
            }
            New-UDEChart -Data $licences -Type step -X Month -Y Purchased, 'In use' -YMin 0 -Height 320px
        }
    }
    @{ Section = 'Lines and time'; Title = 'A changing mix over time (theme river)'; Text = '-Type themeriver stacks one band per -GroupBy value around a centre line: open findings per week by type.'; Code = {
            $rng = [System.Random]::new(6)
            $types = [ordered]@{
                'Patch > 30 days' = @{ Base = 80; Trend = 1.5 }
                'Not in CMDB'     = @{ Base = 60; Trend = -2.5 }
                'No EDR'          = @{ Base = 45; Trend = -2 }
                'No backup'       = @{ Base = 30; Trend = -1 }
            }
            $findings = foreach ($w in 0..15) {
                foreach ($type in $types.Keys) {
                    [pscustomobject]@{
                        Week     = ([datetime]'2026-08-03').AddDays(7 * $w)
                        Type     = $type
                        Findings = [math]::Max(2, [math]::Round($types[$type].Base + $types[$type].Trend * $w + $rng.Next(-6, 7)))
                    }
                }
            }
            New-UDEChart -Data $findings -Type themeriver -X Week -GroupBy Type -Y Findings -Height 360px
        }
    }
    #endregion

    #region Distributions
    @{ Section = 'Distributions'; Title = 'Lead time histogram with SLA'; Text = 'Bins, a median line and a fixed SLA line; durations in hours.'; Code = {
            $rng = [System.Random]::new(7)
            $lead = 1..600 | ForEach-Object { [pscustomobject]@{ Hours = [math]::Round([math]::Exp(2.6 + 0.8 * ($rng.NextDouble() + $rng.NextDouble() - 1)), 1) } }
            New-UDEChart -Data $lead -Type histogram -Y Hours -Bins 24 -Format 'duration:h' -MarkLine 'median', @{ value = 48; name = 'SLA'; color = '#e53935' } -Height 320px
        }
    }
    @{ Section = 'Distributions'; Title = 'Boxplot per team'; Text = 'Quartiles, whiskers and outliers are computed from the raw values.'; Code = {
            $rng = [System.Random]::new(9)
            $rows = foreach ($team in 'Service Desk', 'Network', 'Server', 'Applications') { 1..80 | ForEach-Object { [pscustomobject]@{ Team = $team; Hours = [math]::Round(4 + $team.Length * $rng.NextDouble() * 3, 1) } } }
            New-UDEChart -Data $rows -Type boxplot -X Team -Y Hours -Format 'number:1' -Height 320px
        }
    }
    @{ Section = 'Distributions'; Title = 'Every ticket per team'; Text = 'The same kind of data as single points: clusters and gaps that a boxplot hides. Point at one to see its ticket.'; Code = {
            $rng = [System.Random]::new(9)
            $rows = foreach ($team in 'Service Desk', 'Network', 'Server', 'Applications') { 1..80 | ForEach-Object { [pscustomobject]@{ Team = $team; Hours = [math]::Round(4 + $team.Length * $rng.NextDouble() * 3, 1); Ticket = 'INC-{0:D4}' -f $rng.Next(10000) } } }
            New-UDEChart -Data $rows -Type strip -X Team -Y Hours -Format 'number:1' -Height 320px
        }
    }
    #endregion

    #region Shares
    @{ Section = 'Shares'; Title = 'Donut'; Text = 'Labels with value and share; small slices move their label inside on narrow screens.'; Code = {
            $channels = @(
                [pscustomobject]@{ Channel = 'Mail'; Tickets = 812 }
                [pscustomobject]@{ Channel = 'Phone'; Tickets = 455 }
                [pscustomobject]@{ Channel = 'Portal'; Tickets = 390 }
                [pscustomobject]@{ Channel = 'Monitoring'; Tickets = 168 }
            )
            New-UDEChart -Data $channels -Type donut -X Channel -Y Tickets -Height 320px
        }
    }
    @{ Section = 'Layout'; Title = 'Phone layout from a wider width'; Text = '-NarrowWidth 900: the narrow rules apply on this page too; the legend set in -Options stays where it is.'; Code = {
            $channels = @(
                [pscustomobject]@{ Channel = 'Mail'; Tickets = 812 }
                [pscustomobject]@{ Channel = 'Phone'; Tickets = 455 }
                [pscustomobject]@{ Channel = 'Portal'; Tickets = 390 }
            )
            New-UDEChart -Data $channels -Type pie -X Channel -Y Tickets -NarrowWidth 900 -Height 300px -Options @{ legend = @{ top = 10; left = 0; orient = 'vertical' } }
        }
    }
    @{ Section = 'Shares'; Title = 'Pie as a rose'; Text = '-Rose turns a pie into a Nightingale chart: the radius shows the value.'; Code = {
            $categories = 'Password reset', 'Hardware', 'Network', 'Access request', 'Software', 'E-mail', 'VPN', 'Printer'
            $tickets = $categories | ForEach-Object -Begin { $i = 0 } -Process {
                $i++
                [pscustomobject]@{ Category = $_; Tickets = 300 - 28 * $i + 5 * $_.Length }
            }
            New-UDEChart -Data ($tickets | Sort-Object Tickets -Descending) -Type pie -Rose -X Category -Y Tickets -Height 340px
        }
    }
    @{ Section = 'Shares'; Title = 'Funnel'; Code = {
            $stages = @(
                [pscustomobject]@{ Stage = 'Created'; Tickets = 2000 }
                [pscustomobject]@{ Stage = 'Answered within 1 h'; Tickets = 1640 }
                [pscustomobject]@{ Stage = 'Closed'; Tickets = 1810 }
                [pscustomobject]@{ Stage = 'Closed within SLA'; Tickets = 1525 }
            )
            New-UDEChart -Data $stages -Type funnel -X Stage -Y Tickets -Height 320px
        }
    }
    @{ Section = 'Shares'; Title = 'Treemap from paths'; Text = '-Path takes the levels from the root; click a box to zoom in.'; Code = {
            $costs = @(
                [pscustomobject]@{ Area = 'Infrastructure'; Item = 'Compute'; EUR = 42000 }
                [pscustomobject]@{ Area = 'Infrastructure'; Item = 'Storage'; EUR = 18500 }
                [pscustomobject]@{ Area = 'Infrastructure'; Item = 'Network'; EUR = 9200 }
                [pscustomobject]@{ Area = 'Licences'; Item = 'Microsoft'; EUR = 31000 }
                [pscustomobject]@{ Area = 'Licences'; Item = 'Backup'; EUR = 7600 }
                [pscustomobject]@{ Area = 'Staff'; Item = 'Operations'; EUR = 54000 }
            )
            New-UDEChart -Data $costs -Type treemap -Path Area, Item -Y EUR -Format 'compactcurrency:EUR' -Height 340px
        }
    }
    @{ Section = 'Shares'; Title = 'Sunburst from one path column'; Text = 'One "a/b/c" column is the whole hierarchy; the rings go outwards from the root, a click zooms into a folder.'; Code = {
            $folders = @(
                [pscustomobject]@{ Folder = 'Shares/Finance/Reports'; Size = 320GB }
                [pscustomobject]@{ Folder = 'Shares/Finance/Archive'; Size = 910GB }
                [pscustomobject]@{ Folder = 'Shares/HR'; Size = 140GB }
                [pscustomobject]@{ Folder = 'Profiles/Roaming'; Size = 610GB }
                [pscustomobject]@{ Folder = 'Profiles/Redirected'; Size = 450GB }
                [pscustomobject]@{ Folder = 'Software/Installers'; Size = 260GB }
                [pscustomobject]@{ Folder = 'Software/Images'; Size = 380GB }
            )
            New-UDEChart -Data $folders -Type sunburst -Path Folder -Y Size -Format bytes -Height 360px
        }
    }
    #endregion

    #region Heatmaps and calendars
    @{ Section = 'Heatmaps and calendars'; Title = 'Weekday x hour'; Code = {
            $days = 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'
            $grid = foreach ($h in 0..23) { foreach ($d in $days) { [pscustomobject]@{ Hour = '{0:00}' -f $h; Weekday = $d; Tickets = [math]::Max(0, [math]::Round(30 * [math]::Sin(($h - 6) / 4) * ($(if ($days.IndexOf($d) -lt 5) { 1 } else { 0.3 })))) } } }
            New-UDEChart -Data $grid -Type heatmap -X Hour -Y Weekday -Value Tickets -Height 320px -Options @{ yAxis = @{ inverse = $true } }
        }
    }
    @{ Section = 'Heatmaps and calendars'; Title = 'A neutral temperature'; Text = '10 degrees are neutral: colder months are blue, warmer ones red.'; Code = {
            $months = 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
            $means = [ordered]@{ North = -4, -3, 1, 6, 12, 16, 19, 18, 13, 7, 2, -2; Centre = 1, 2, 6, 10, 15, 18, 21, 20, 16, 11, 5, 2; South = 8, 9, 12, 15, 19, 24, 27, 27, 23, 18, 13, 9 }
            $weather = foreach ($region in $means.Keys) { foreach ($i in 0..11) { [pscustomobject]@{ Region = $region; Month = $months[$i]; Degrees = $means[$region][$i] } } }
            New-UDEChart -Data $weather -Type heatmap -X Month -Y Region -Value Degrees -ColorScaleMidpoint 10 -DataLabels -Height 280px
        }
    }
    @{ Section = 'Heatmaps and calendars'; Title = 'Calendar'; Code = {
            $rng = [System.Random]::new(3)
            $days = 0..240 | ForEach-Object { [pscustomobject]@{ Date = ([datetime]'2026-03-01').AddDays($_).ToString('yyyy-MM-dd'); Changes = $rng.Next(0, 25) } }
            New-UDEChart -Data $days -Type calendar -X Date -Y Changes -Height 220px
        }
    }
    #endregion

    #region Finance
    @{ Section = 'Finance'; Title = 'Waterfall: from revenue to result'; Code = {
            $bridge = @(
                [pscustomobject]@{ Step = 'Revenue'; EUR = 1200000 }
                [pscustomobject]@{ Step = 'Staff'; EUR = -540000 }
                [pscustomobject]@{ Step = 'Licences'; EUR = -210000 }
                [pscustomobject]@{ Step = 'Hardware'; EUR = -130000 }
                [pscustomobject]@{ Step = 'Other'; EUR = -60000 }
                [pscustomobject]@{ Step = 'Result'; EUR = 0 }
            )
            New-UDEChart -Data $bridge -Type waterfall -X Step -Y EUR -Totals Result -TotalColor '#607d8b' -Format 'compactcurrency:EUR' -Height 340px
        }
    }
    @{ Section = 'Finance'; Title = 'Candlestick with volume'; Code = {
            $rng = [System.Random]::new(11); $price = 100
            $days = 0..59 | ForEach-Object {
                $open = $price; $price = [math]::Round($price + $rng.NextDouble() * 6 - 3, 2)
                [pscustomobject]@{ Date = ([datetime]'2026-08-03').AddDays($_); Open = $open; Close = $price; Low = [math]::Min($open, $price) - 1; High = [math]::Max($open, $price) + 1; Volume = $rng.Next(1000, 5000) }
            }
            New-UDEChart -Data $days -Type candlestick -X Date -Open Open -Close Close -Low Low -High High -Volume Volume -Height 380px
        }
    }
    #endregion

    #region Operations
    @{ Section = 'Operations'; Title = 'Backup windows (gantt)'; Text = 'Bars from -Start to -End per lane, coloured by -GroupBy.'; Code = {
            $night = [datetime]'2026-11-04 21:00'
            $jobs = foreach ($srv in 1..6) { foreach ($k in 0..2) { $s = $night.AddMinutes(20 * $srv + 70 * $k); [pscustomobject]@{ Server = 'srv-{0:00}' -f $srv; Start = $s; End = $s.AddMinutes(45 + 5 * $srv); Result = @('Success', 'Success', 'Warning', 'Failed')[($srv + $k) % 4] } } }
            New-UDEChart -Data $jobs -Type gantt -X Server -Start Start -End End -GroupBy Result -ColorMap @{ Success = '#157554', '#31bf6a'; Warning = '#d97d00', '#fb8c00'; Failed = '#c62828', '#e53935' } -Height 340px
        }
    }
    @{ Section = 'Operations'; Title = 'Events per service'; Text = 'One circle per event at its -Start time, sized by -Size. Five lanes at 400 px get a time line each; many lanes become rows of one grid.'; Code = {
            $rng = [System.Random]::new(4)
            $events = foreach ($i in 1..60) { [pscustomobject]@{ Service = @('Mail', 'VPN', 'ERP', 'File shares', 'Web shop')[$rng.Next(5)]; Time = ([datetime]'2026-11-02').AddHours($rng.Next(14 * 24)); Kind = @('Incident', 'Change', 'Deployment')[$rng.Next(3)]; Users = 5 + $rng.Next(400) } }
            New-UDEChart -Data $events -Type events -X Service -Start Time -GroupBy Kind -Size Users -Height 400px
        }
    }
    @{ Section = 'Operations'; Title = 'Gauge with bands'; Code = {
            New-UDEChart -Data @([pscustomobject]@{ SLA = 98.7 }) -Type gauge -Y SLA -Min 90 -Max 100 -GaugeStyle Grade -Format 'percent100:1' `
                -Thresholds @{ value = 95; color = '#e53935' }, @{ value = 99; color = '#d97d00' }, @{ value = 100; color = '#157554' } -Height 300px
        }
    }
    #endregion

    #region Relations and hierarchies
    @{ Section = 'Relations and hierarchies'; Title = 'Network path (layered graph)'; Text = 'Columns follow the links; ports on the lines, details in the tooltip.'; Code = {
            $links = @(
                [pscustomobject]@{ From = 'fw-01'; To = 'core-01'; Kind = 'Firewall'; ToKind = 'Switch'; Ports = 'port9 > Te1/0/1'; Vlan = 'trunk' }
                [pscustomobject]@{ From = 'core-01'; To = 'access-01'; Kind = 'Switch'; ToKind = 'Switch'; Ports = 'Te1/0/11 > Te1/1/1'; Vlan = 'trunk' }
                [pscustomobject]@{ From = 'core-01'; To = 'access-02'; Kind = 'Switch'; ToKind = 'Switch'; Ports = 'Te1/0/12 > Te1/1/1'; Vlan = 'trunk' }
                [pscustomobject]@{ From = 'access-01'; To = 'esx-01'; Kind = 'Switch'; ToKind = 'Host'; Ports = 'Gi1/0/11 > vmnic0'; Vlan = '120' }
                [pscustomobject]@{ From = 'access-02'; To = 'esx-01'; Kind = 'Switch'; ToKind = 'Host'; Ports = 'Gi1/0/11 > vmnic1'; Vlan = '120' }
                [pscustomobject]@{ From = 'esx-01'; To = 'vm-web'; Kind = 'Host'; ToKind = 'VM'; Ports = ''; Vlan = '120' }
                [pscustomobject]@{ From = 'esx-01'; To = 'vm-db'; Kind = 'Host'; ToKind = 'VM'; Ports = ''; Vlan = '120' }
            )
            New-UDEChart -Data $links -Type graph -Layout Layered -Source From -Target To -GroupBy Kind -TargetGroup ToKind -EdgeLabel Ports -Undirected `
                -TooltipTemplate "{From} > {To}`nPorts: {Ports}`nVLAN: {Vlan}" -Height 380px
        }
    }
    @{ Section = 'Relations and hierarchies'; Title = 'Folders as a tree'; Text = 'One "a/b/c" column or several -Path columns; label and tooltip from templates.'; Code = {
            $vms = @(
                [pscustomobject]@{ Folder = 'vCenter/Customer A/Production/vm-a1'; Name = 'vm-a1'; Cpu = 4; RamGB = 16 }
                [pscustomobject]@{ Folder = 'vCenter/Customer A/Production/vm-a2'; Name = 'vm-a2'; Cpu = 8; RamGB = 32 }
                [pscustomobject]@{ Folder = 'vCenter/Customer A/Test/vm-a3'; Name = 'vm-a3'; Cpu = 2; RamGB = 8 }
                [pscustomobject]@{ Folder = 'vCenter/Customer B/Production/vm-b1'; Name = 'vm-b1'; Cpu = 4; RamGB = 16 }
                [pscustomobject]@{ Folder = 'vCenter/Infrastructure/Management/vm-mgmt'; Name = 'vm-mgmt'; Cpu = 2; RamGB = 4 }
            )
            New-UDEChart -Data $vms -Type tree -Path Folder -Depth 4 -LabelTemplate '{Name} ({Cpu} vCPU)' -TooltipColumns 'vCPU=Cpu', 'Memory (GB)=RamGB' -Height 360px
        }
    }
    @{ Section = 'Relations and hierarchies'; Title = 'Flows (sankey)'; Code = {
            $flows = @(
                [pscustomobject]@{ Source = 'Mail'; Target = 'Service Desk'; Value = 520 }
                [pscustomobject]@{ Source = 'Phone'; Target = 'Service Desk'; Value = 310 }
                [pscustomobject]@{ Source = 'Monitoring'; Target = 'Server'; Value = 140 }
                [pscustomobject]@{ Source = 'Service Desk'; Target = 'Closed'; Value = 700 }
                [pscustomobject]@{ Source = 'Service Desk'; Target = 'Server'; Value = 130 }
                [pscustomobject]@{ Source = 'Server'; Target = 'Closed'; Value = 250 }
                [pscustomobject]@{ Source = 'Server'; Target = 'Waiting'; Value = 20 }
            )
            New-UDEChart -Data $flows -Type sankey -Height 340px
        }
    }
    @{ Section = 'Relations and hierarchies'; Title = 'Overlaps (chord)'; Code = {
            $shared = @(
                [pscustomobject]@{ Source = 'Virtualisation'; Target = 'Backup'; Assets = 410 }
                [pscustomobject]@{ Source = 'Virtualisation'; Target = 'EDR'; Assets = 380 }
                [pscustomobject]@{ Source = 'Backup'; Target = 'EDR'; Assets = 350 }
                [pscustomobject]@{ Source = 'EDR'; Target = 'CMDB'; Assets = 300 }
                [pscustomobject]@{ Source = 'Backup'; Target = 'CMDB'; Assets = 260 }
            )
            New-UDEChart -Data $shared -Type chord -Source Source -Target Target -Value Assets -Legend None -Height 360px
        }
    }
    #endregion

    #region Comparisons
    @{ Section = 'Comparisons'; Title = 'KPI matrix with sparklines'; Text = 'One small chart per row and column, one scale per column.'; Code = {
            $kpis = foreach ($c in 'Customer A', 'Customer B', 'Customer C') {
                foreach ($k in 'Tickets', 'SLA %', 'Backup %') {
                    foreach ($w in 1..10) { [pscustomobject]@{ Customer = $c; Kpi = $k; Week = "W$w"; Value = switch ($k) { 'Tickets' { 40 + 5 * $c.Length + ($w % 4) * 6 } 'SLA %' { 97 + ($w % 3) } default { 98 + ($w % 2) } } } }
                }
            }
            New-UDEChart -Data $kpis -Type matrix -Y Customer -GroupBy Kpi -X Week -Value Value -CellType Area -Height 300px
        }
    }
    @{ Section = 'Comparisons'; Title = 'Two measures per item (scatter)'; Text = 'One point per datastore: latency against IOPS, -Size scales the point by the capacity, -GroupBy colours the tiers.'; Code = {
            $rng = [System.Random]::new(3)
            $tiers = [ordered]@{
                Flash  = @{ IOPS = 40000; Ms = 0.5 }
                Hybrid = @{ IOPS = 10000; Ms = 3 }
                Disk   = @{ IOPS = 6000; Ms = 5.5 }
            }
            $datastores = foreach ($tier in $tiers.Keys) {
                foreach ($n in 1..12) {
                    $load = $rng.NextDouble()
                    [pscustomobject]@{
                        Datastore = '{0}-{1:00}' -f $tier, $n
                        Tier      = $tier
                        IOPS      = [math]::Round($tiers[$tier].IOPS * (0.2 + $load))
                        Latency   = [math]::Round($tiers[$tier].Ms * (0.5 + 0.6 * $load + 0.5 * $rng.NextDouble()), 1)
                        TB        = $rng.Next(4, 64)
                    }
                }
            }
            New-UDEChart -Data $datastores -Type scatter -X IOPS -Y Latency -Size TB -GroupBy Tier -XAxisType Value -XFormat compact `
                -XTitle IOPS -YTitle 'ms' -MarkLine @{ value = 5; name = 'SLA' } -Height 340px
        }
    }
    @{ Section = 'Comparisons'; Title = 'Many measures (parallel)'; Text = 'Drag along an axis to keep only the lines in that range; -OnSelect gets their rows.'; Code = {
            $rng = [System.Random]::new(5)
            $servers = 1..60 | ForEach-Object { [pscustomobject]@{ Name = 'srv-{0:00}' -f $_; Class = @('Windows', 'Linux')[$_ % 2]; Cpu = @(2, 4, 8, 16)[$rng.Next(0, 4)]; DiskPct = $rng.Next(30, 98); PatchDays = $rng.Next(0, 60) } }
            New-UDEChart -Data $servers -Type parallel -X Name -GroupBy Class -Y Cpu, DiskPct, PatchDays -Height 340px -OnSelect { Show-UDToast -Message "$($EventData.count) servers" }
        }
    }
    @{ Section = 'Comparisons'; Title = 'Radar'; Code = {
            $teams = @(
                [pscustomobject]@{ Team = 'Service Desk'; Speed = 8; Quality = 7; Coverage = 9; Docs = 5 }
                [pscustomobject]@{ Team = 'Server'; Speed = 6; Quality = 9; Coverage = 6; Docs = 8 }
            )
            New-UDEChart -Data $teams -Type radar -X Team -Y Speed, Quality, Coverage, Docs -Max 10 -Height 320px
        }
    }
    @{ Section = 'Comparisons'; Title = 'Small multiples'; Text = '-Facet draws one small chart per value, all on one scale.'; Code = {
            $rows = foreach ($d in 'Mon', 'Tue', 'Wed', 'Thu', 'Fri') { foreach ($h in 8..18) { [pscustomobject]@{ Day = $d; Hour = $h; Calls = [math]::Round(20 + 15 * [math]::Sin(($h - 8) / 3) + $d.Length) } } }
            New-UDEChart -Data $rows -Type line -X Hour -Y Calls -Facet Day -FacetColumns 5 -XAxisType Category -Height 220px
        }
    }
    @{ Section = 'Comparisons'; Title = 'Rank over time (bump)'; Text = 'The rank of each item per period by its value; lines cross when one overtakes another.'; Code = {
            # per month the tickets of Customer A, B, C and D
            $tickets = [ordered]@{ Jun = 92, 60, 75, 40; Jul = 85, 72, 68, 55; Aug = 70, 88, 62, 66; Sep = 64, 90, 80, 58; Oct = 58, 75, 94, 70; Nov = 51, 66, 99, 83 }
            $ranking = foreach ($m in $tickets.Keys) { $i = 0; foreach ($c in 'Customer A', 'Customer B', 'Customer C', 'Customer D') { [pscustomobject]@{ Month = $m; Customer = $c; Tickets = $tickets[$m][$i++] } } }
            New-UDEChart -Data $ranking -Type bump -X Month -GroupBy Customer -Y Tickets -Height 320px
        }
    }
    @{ Section = 'Comparisons'; Title = 'Around the clock (polar)'; Text = 'Categories around a circle; -Aggregate Count counts raw rows per category.'; Code = {
            $calls = foreach ($i in 1..400) { [pscustomobject]@{ Id = $i; Hour = '{0:00}' -f [int](8 + 4 * [math]::Sin($i) + ($i % 7)) } }
            New-UDEChart -Data ($calls | Sort-Object Hour) -Type polar -X Hour -Y Id -Aggregate Count -Legend None -Height 340px
        }
    }
    @{ Section = 'Comparisons'; Title = 'Progress rings (radialbar)'; Text = 'One ring per category; -Max is three quarters of the circle, the names sit in the free quarter.'; Code = {
            $compliance = @(
                [pscustomobject]@{ Customer = 'Customer A'; Compliance = 96 }
                [pscustomobject]@{ Customer = 'Customer B'; Compliance = 88 }
                [pscustomobject]@{ Customer = 'Customer D'; Compliance = 61 }
            )
            New-UDEChart -Data $compliance -Type radialbar -X Customer -Y Compliance -Min 0 -Max 100 -Format 'percent100:0' -Legend None -Height 300px
        }
    }
    #endregion

    #region Interaction
    @{ Section = 'Interaction'; Title = 'Click and range selection'; Text = 'In an app these script blocks run on the server; here the page shows the $EventData they would get.'; Code = {
            $daily = 0..29 | ForEach-Object { [pscustomobject]@{ Day = ([datetime]'2026-10-01').AddDays($_); Opened = 30 + ($_ % 7) * 4 } }
            # -EventColumns: only these columns of the row travel back to the server
            New-UDEChart -Data $daily -Type bar -X Day -Y Opened -Brush -EventColumns Day, Opened -OnClick {
                # on a time axis $EventData.name is empty: the day comes from the row
                Show-UDToast -Message ('{0}: {1} tickets' -f ([string]$EventData.row.Day).Substring(0, 10), $EventData.row.Opened)
            } -OnSelect {
                $Session:Range = $EventData; Sync-UDElement -Id 'ticket-table'
            } -Height 320px
        }
    }
    @{ Section = 'Interaction'; Title = 'Tooltip on the hovered segment'; Text = 'Point at a segment: its value and the stack total. Point between the stacks: the total only. -TooltipMode Axis lists every series instead.'; Code = {
            $storage = foreach ($site in 'Berlin', 'Hamburg', 'Munich', 'Vienna', 'Zurich', 'Prague') {
                foreach ($dept in 'Finance', 'HR', 'IT', 'Legal', 'Marketing', 'Production', 'Sales', 'Support') {
                    [pscustomobject]@{ Site = $site; Department = $dept; GB = 40 + 9 * $site.Length + 13 * $dept.Length }
                }
            }
            New-UDEChart -Data $storage -Type bar -X Site -Y GB -GroupBy Department -Stacked -Format 'integer' -Height 340px
        }
    }
    @{ Section = 'Interaction'; Title = 'Corporate design'; Text = 'An ECharts theme per mode - a hashtable, or the JSON the ECharts theme builder downloads - merged over the module''s own. Set it once for an app with $PSDefaultParameterValues.'; Code = {
            $quarters = 'Q1', 'Q2', 'Q3', 'Q4' | ForEach-Object -Begin { $q = 0 } -Process { $q++; [pscustomobject]@{ Quarter = $_; Managed = 300 + 40 * $q; Projects = 180 + 25 * $q; Licences = 90 + 10 * $q } }
            $light = @{ color = @('#003b6f', '#f28c28', '#6c8ebf'); title = @{ textStyle = @{ color = '#003b6f' } } }
            $dark = @{ color = @('#6fa8dc', '#f6b26b', '#9fc5e8'); title = @{ textStyle = @{ color = '#9fc5e8' } } }
            New-UDEChart -Data $quarters -Type bar -X Quarter -Y Managed, Projects, Licences -Stacked -LightTheme $light -DarkTheme $dark -Height 300px
        }
    }
    @{ Section = 'Interaction'; Title = 'One chart in its own colours'; Text = 'The properties set with -Style reach this chart only; every other chart keeps the app''s values.'; Code = {
            $weeks = 1..12 | ForEach-Object { [pscustomobject]@{ Week = "W$_"; Tickets = 40 + 3 * $_ + 9 * ($_ % 3) } }
            $look = @{ '--psu-chart-1' = '#26a69a'; '--psu-chart-trend-color' = '#ef6c00'; '--psu-chart-trend-width' = '3' }
            New-UDEChart -Data $weeks -Type bar -X Week -Y Tickets -Trend Linear -Style $look -Height 300px
        }
    }
    @{ Section = 'Interaction'; Title = 'Fixed colours per category'; Text = '-ColorMap: Failed is always red and Success always green, whichever states the data has and in every chart type; two colours give one per mode.'; Code = {
            $states = @{ Failed = '#c62828', '#e53935'; Warning = '#d97d00', '#fb8c00'; Success = '#157554', '#31bf6a' }
            $nights = 1..7 | ForEach-Object { [pscustomobject]@{ Night = "Day $_"; Success = 180 + 3 * $_; Warning = 12 + $_ % 4; Failed = $_ % 3 } }
            New-UDEChart -Data $nights -Type bar -X Night -Y Success, Warning, Failed -Stacked -ColorMap $states -Height 300px
        }
    }
    @{ Section = 'Interaction'; Title = 'When there is nothing to show'; Text = 'Empty data shows "No data" in place of bare axes; -EmptyText says what it means for this chart.'; Code = {
            $jobs = 'Backup', 'Patch', 'Report' | ForEach-Object { [pscustomobject]@{ Job = $_; State = 'Completed'; Minutes = 5 * $_.Length } }
            $failed = @($jobs | Where-Object State -EQ 'Failed')
            New-UDEChart -Data $failed -Type bar -X Job -Y Minutes -EmptyText 'No failed jobs today' -Height 240px
        }
    }
    @{ Section = 'Interaction'; Title = 'Anything else: -Options'; Text = 'The full Apache ECharts option, merged over what the parameters built.'; Code = {
            $months = 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun' | ForEach-Object -Begin { $i = 0 } -Process { $i++; [pscustomobject]@{ Month = $_; Tickets = 300 + 20 * $i; SLA = 96 + $i / 2 } }
            New-UDEChart -Data $months -Type bar -X Month -Y Tickets, SLA -SecondaryY SLA -SecondaryTitle 'SLA %' -Height 320px -Options @{
                series = @(@{ itemStyle = @{ borderRadius = 6 } }, @{ type = 'line'; smooth = $true })
            }
        }
    }
    #endregion

    #region Perspective
    @{ Section = 'Perspective'; Title = 'Datagrid that readers rearrange'; Text = 'Sort, filter and group in the editor (Edit view); Table and Chart switch between the grid and a chart. A click on a cell gives the row, as $EventData would.'; Code = {
            $rng = [System.Random]::new(42)
            $tickets = foreach ($i in 1..800) {
                [pscustomobject]@{
                    Id        = 10000 + $i
                    Created   = ([datetime]'2026-10-01').AddDays($rng.Next(0, 30)).AddHours($rng.Next(7, 19))
                    Team      = ('Service Desk', 'Network', 'Server', 'Applications')[$rng.Next(0, 4)]
                    Priority  = 'P{0}' -f $rng.Next(1, 5)
                    Status    = ('Open', 'Waiting', 'Closed', 'Closed')[$rng.Next(0, 4)]
                    LeadHours = [math]::Round(2 + 40 * $rng.NextDouble(), 1)
                }
            }
            New-UDPerspective -Data $tickets -Sort 'Created desc' -Height 420px -OnClick {
                Show-UDToast -Message ('Ticket {0}, {1}' -f $EventData.row.Id, $EventData.row.Team)
            }
        }
    }
    @{ Section = 'Perspective'; Title = 'Pivot: tickets per team and priority'; Text = '-GroupBy rows, -SplitBy columns, -Aggregates per column; the reader can change all of it.'; Code = {
            $rng = [System.Random]::new(7)
            $tickets = foreach ($i in 1..800) {
                [pscustomobject]@{ Id = $i; Team = ('Service Desk', 'Network', 'Server', 'Applications')[$rng.Next(0, 4)]; Priority = 'P{0}' -f $rng.Next(1, 5); LeadHours = [math]::Round(2 + 40 * $rng.NextDouble(), 1) }
            }
            New-UDPerspective -Data $tickets -GroupBy Team -SplitBy Priority -Columns Id, LeadHours -Aggregates @{ Id = 'count'; LeadHours = 'avg' } -Height 320px
        }
    }
    @{ Section = 'Perspective'; Title = 'How warm is a sunny day?'; Source = $openMeteo; Text = 'One point per city and day from the Open-Meteo archive, 2024 and 2025: hours of sunshine to the right, the mean temperature in degrees Celsius up. -SplitBy gives each city a chart of its own. Table shows the rows behind the points.'; Code = {
            $cities = 'Berlin', 'London', 'Madrid', 'New York', 'Tokyo', 'Sydney'
            $answers = Invoke-RestMethod 'https://archive-api.open-meteo.com/v1/archive?latitude=52.52,51.51,40.42,40.71,35.69,-33.87&longitude=13.41,-0.13,-3.70,-74.01,139.69,151.21&start_date=2024-01-01&end_date=2025-12-31&daily=temperature_2m_max,temperature_2m_min,temperature_2m_mean,precipitation_sum,sunshine_duration&timezone=auto'
            $days = for ($c = 0; $c -lt $cities.Count; $c++) {
                $daily = $answers[$c].daily
                for ($d = 0; $d -lt $daily.time.Count; $d++) {
                    [pscustomobject]@{ City = $cities[$c]; Sunshine = [math]::Round($daily.sunshine_duration[$d] / 3600, 1); Temperature = $daily.temperature_2m_mean[$d] }
                }
            }
            New-UDPerspective -Data $days -Plugin 'X/Y Scatter' -Columns Sunshine, Temperature -SplitBy City -Config @{ title = 'Sunshine (hours) and temperature per day' } -Height 700px
        }
    }
    @{ Section = 'Perspective'; Title = 'Which month is sunny in which city?'; Source = $openMeteo; Text = 'The same archive as a heatmap: the average hours of sunshine a day, per month and city. -Settings opens the editor at the start: drag City out of Split By, or pick another chart at the top.'; Code = {
            $cities = 'Berlin', 'London', 'Madrid', 'New York', 'Tokyo', 'Sydney'
            $answers = Invoke-RestMethod 'https://archive-api.open-meteo.com/v1/archive?latitude=52.52,51.51,40.42,40.71,35.69,-33.87&longitude=13.41,-0.13,-3.70,-74.01,139.69,151.21&start_date=2024-01-01&end_date=2025-12-31&daily=temperature_2m_max,temperature_2m_min,temperature_2m_mean,precipitation_sum,sunshine_duration&timezone=auto'
            $days = for ($c = 0; $c -lt $cities.Count; $c++) {
                $daily = $answers[$c].daily
                for ($d = 0; $d -lt $daily.time.Count; $d++) {
                    [pscustomobject]@{ City = $cities[$c]; Month = $daily.time[$d].Substring(5, 2); Sunshine = [math]::Round($daily.sunshine_duration[$d] / 3600, 1) }
                }
            }
            New-UDPerspective -Data $days -Plugin Heatmap -GroupBy Month -SplitBy City -Columns Sunshine -Aggregates @{ Sunshine = 'avg' } -Config @{ title = 'Hours of sunshine a day, per month and city' } -Settings -Height 560px
        }
    }
    @{ Section = 'Perspective'; Title = 'Perspective chart: open tickets per team'; Text = 'A chart plugin with a filter; the WebGL charts redraw as the reader changes the grouping.'; Code = {
            $rng = [System.Random]::new(3)
            $tickets = foreach ($i in 1..800) {
                [pscustomobject]@{ Id = $i; Team = ('Service Desk', 'Network', 'Server', 'Applications')[$rng.Next(0, 4)]; Customer = 'Customer {0}' -f [char](65 + $rng.Next(0, 5)); Status = ('Open', 'Closed', 'Closed')[$rng.Next(0, 3)] }
            }
            New-UDPerspective -Data $tickets -Plugin 'Y Bar' -GroupBy Customer -SplitBy Team -Columns Id -Aggregates @{ Id = 'count' } -Filter 'Status == Open' -Height 360px
        }
    }
    #endregion

    #region Pivot
    @{ Section = 'Pivot'; Title = 'Pivot report from a web API'; App = 'Python releases'; Source = $endoflife; Text = 'One line: the release cycles of Python from endoflife.date, one row each. Click a field to put it into Rows or Values, or drag it into a zone.'; Code = {
            New-UDPivotReport -Id 'python' -Data (Invoke-RestMethod 'https://endoflife.date/api/python.json')
        }
    }
    @{ Section = 'Pivot'; Title = 'Weather of six cities'; Source = $openMeteo; Text = 'One row per city and day from the Open-Meteo archive. The start view is a table of the mean temperature per month of the year and city, as a colour scale from blue to orange. Chart draws it as lines; Both shows the table and the chart side by side on a report at least 1,024 pixels wide.'; Code = {
            $cities = 'Berlin', 'London', 'Madrid', 'New York', 'Tokyo', 'Sydney'
            $answers = Invoke-RestMethod 'https://archive-api.open-meteo.com/v1/archive?latitude=52.52,51.51,40.42,40.71,35.69,-33.87&longitude=13.41,-0.13,-3.70,-74.01,139.69,151.21&start_date=2024-01-01&end_date=2025-12-31&daily=temperature_2m_max,temperature_2m_min,temperature_2m_mean,precipitation_sum,sunshine_duration&timezone=auto'
            $days = for ($c = 0; $c -lt $cities.Count; $c++) {
                $daily = $answers[$c].daily
                for ($d = 0; $d -lt $daily.time.Count; $d++) {
                    [pscustomobject]@{ City = $cities[$c]; Date = [datetime]$daily.time[$d]; Temperature = $daily.temperature_2m_mean[$d] }
                }
            }
            New-UDPivotReport -Id 'weather' -Data $days -Height 760px -Zones Folded -FieldList Collapsed -Tips Off -TimeZone UTC -View @{
                derived = @(@{ name = 'Month'; field = 'Date'; by = 'month' })
                rows = @('Month'); cols = @('City')
                values = @(@{ field = 'Temperature'; agg = 'average'; format = 'number:1'; conditional = @{ type = 'colorScale'; colors = @('#1771be', '#e4e6e9', '#d97d00') } })
                display = 'table'; chart = @{ type = 'line' }
            }
        }
    }
    @{ Section = 'Pivot'; Title = 'Start view, field names and templates'; App = 'End of life'; Source = $endoflife; Text = 'Five products from the same API. -View opens the report with end of life per year and product, -FieldDefaults gives the fields names, descriptions and types, -Locale en-GB formats dates and numbers, and -Templates puts two views into the Views menu.'; Code = {
            $cycles = foreach ($product in 'python', 'nodejs', 'postgresql', 'ubuntu', 'powershell') {
                # eol and lts are a date or $true/$false: keep eol's dates, lts as $true/$false
                (Invoke-RestMethod "https://endoflife.date/api/$product.json") | Select-Object @{ n = 'product'; e = { $product } }, cycle, releaseDate,
                    @{ n = 'eol'; e = { if ($_.eol -is [string]) { $_.eol } } }, @{ n = 'lts'; e = { [bool]$_.lts } }, latest
            }
            $eolPerYear = @{
                derived = @(@{ name = 'End of life (year)'; field = 'eol'; by = 'year' })
                rows    = @('End of life (year)'); cols = @('product'); values = @(@{ field = 'cycle'; agg = 'count' })
            }
            New-UDPivotReport -Id 'endoflife' -Data $cycles -Locale en-GB -View $eolPerYear -FieldDefaults @{
                product     = @{ Label = 'Product' }
                cycle       = @{ Label = 'Release cycle' }
                releaseDate = @{ Label = 'Released'; Type = 'date' }
                eol         = @{ Label = 'End of life'; Type = 'date'; Description = 'The day support ends; empty while endoflife.date knows no date.'; Href = 'https://endoflife.date/' }
                lts         = @{ Label = 'LTS'; Description = 'A long-term support release.' }
                latest      = @{ Label = 'Latest version' }
            } -Templates @(
                @{ Name = 'End of life per year and product'; View = $eolPerYear }
                @{ Name = 'Releases per year'; View = @{
                        derived = @(@{ name = 'Released (year)'; field = 'releaseDate'; by = 'year' })
                        rows    = @('Released (year)'); cols = @('product'); values = @(@{ field = 'cycle'; agg = 'count' })
                        display = 'chart'; chart = @{ type = 'bar'; stacked = $true }
                    }
                }
            )
        }
    }
    @{ Section = 'Pivot'; Title = 'A report app with loading, views per reader and roles'; App = 'Release cycles'; Source = $endoflife; Text = 'The report in New-UDDynamic with New-UDPivotReportPlaceholder while the server asks the API; readers keep their own views on the server (New-UDPivotFileTemplateStore), readers with the role of -AdminRole publish shared views and see the admin panel, and -OnCellClick runs on the server. The app needs authentication and the role -AdminRole names: without a signed-in $User the readers'' own views stay in the browser, and without that role in $Roles there is no Publish and no admin panel. On this page the report appears at once, the reader is signed in with the role Administrator, and the page shows the $EventData the server would get.'; Code = {
            $products = 'python', 'nodejs', 'postgresql', 'ubuntu', 'debian', 'powershell', 'dotnet', 'mssqlserver', 'windows-server'
            # view files next to the PSU repository: users/<hash>/ for each reader, shared/ for everyone
            $store = New-UDPivotFileTemplateStore -MaxUserViews 20 -LoadTimeoutSec 5
            New-UDDynamic -Id 'release-cycles-report' -LoadingComponent {
                New-UDPivotReportPlaceholder -Height 640px -Locale en-GB -Label 'Release cycles'
            } -Content {
                $cycles = foreach ($product in $products) {
                    foreach ($cycle in (Invoke-RestMethod "https://endoflife.date/api/$product.json")) {
                        [pscustomobject]@{
                            Product          = $product
                            Cycle            = $cycle.cycle
                            Released         = $cycle.releaseDate
                            # a date, or $true/$false when endoflife.date knows none
                            'End of life'    = if ($cycle.eol -is [string]) { $cycle.eol }
                            LTS              = [bool]$cycle.lts
                            'Latest version' = $cycle.latest
                        }
                    }
                }
                $perProduct = @{ rows = @('Product'); cols = @('LTS'); values = @(@{ field = 'Cycle'; agg = 'count' }) }
                New-UDPivotReport -Id 'release-cycles' -Data $cycles -Label 'Release cycles' -SourceName 'Release cycles' -Height 640px -Locale en-GB `
                    -View $perProduct -Templates @(
                        @{ Name = 'Release cycles per product'; View = $perProduct }
                        @{ Name = 'End of life per year'; View = @{
                                derived = @(@{ name = 'End of life (year)'; field = 'End of life'; by = 'year' })
                                rows    = @('End of life (year)'); values = @(@{ field = 'Cycle'; agg = 'count' }); display = 'chart'; chart = @{ type = 'bar' }
                            }
                        }
                    ) -FieldDefaults @{
                        Released      = @{ Type = 'date' }
                        'End of life' = @{ Type = 'date'; Description = 'The day support ends; empty while endoflife.date knows no date.' }
                    } -TemplateStore $store -AdminRole 'Administrator' -OnCellClick {
                        Show-UDToast -Message ('{0} release cycles' -f $EventData.count)
                    }
            }
        }
    }
    @{ Section = 'Pivot'; Title = 'Pivot report from a DataTable'; Text = 'Drag fields from the list into Rows, Columns and Values, switch to Chart, click a number for its rows. Saving a template and clicking a value show the $EventData the server would get.'; Code = {
            # what a SQL query returns: a DataTable with dates, numbers, text and DBNull
            $rng = [System.Random]::new(5)
            $tickets = [System.Data.DataTable]::new()
            foreach ($c in @(@('Ticket', [int]), @('Created', [datetime]), @('Team', [string]), @('Priority', [string]), @('Lead hours', [double]))) { [void]$tickets.Columns.Add($c[0], $c[1]) }
            foreach ($i in 1..1200) {
                $open = $rng.NextDouble() -lt 0.2
                [void]$tickets.Rows.Add(10000 + $i, ([datetime]'2026-10-31').AddDays(-$rng.Next(0, 300)).AddHours($rng.Next(7, 19)),
                    ('Service Desk', 'Network', 'Server', 'Applications')[$rng.Next(0, 4)], 'P{0}' -f $rng.Next(1, 5),
                    $(if ($open) { [DBNull]::Value } else { [math]::Round(2 + 40 * $rng.NextDouble(), 1) }))
            }
            $view = @{ rows = @('Team'); cols = @('Priority'); values = @(@{ field = 'Ticket'; agg = 'count' }) }
            New-UDPivotReport -Id 'pivot-datatable' -Data $tickets -View $view -Height 620px -TimeZone UTC -Templates @(
                @{ Name = 'Tickets per team and priority'; View = $view }
                @{ Name = 'Lead time per month'; View = @{ rows = @('Created'); values = @(@{ field = 'Lead hours'; agg = 'average'; format = 'number:1' }); display = 'chart'; chart = @{ type = 'line' } } }
            ) -OnCellClick {
                Show-UDToast -Message ('{0} tickets' -f $EventData.count)
            } -OnSaveTemplate {
                # checked before it is stored anywhere (see "Templates, view files and roles")
                $json = ConvertFrom-UDPivotView -InputObject $EventData.view -AsJson
                Show-UDToast -Message ('{0} saved ({1} characters)' -f $EventData.name, $json.Length)
            }
        }
    }
    @{ Section = 'Pivot'; Title = 'Chart settings in a view'; Text = 'A start view that opens the chart: lead hours per month and team as stacked bars, Network in a fixed colour, the average as a reference line, the highest and lowest month marked (extremes), and every team with its share in the tooltip. -Zones Folded starts the zones folded under Fields in the report, so the chart gets the room; the heading opens them. Chart settings next to the Chart tab changes all of it; Undo takes each step back.'; Code = {
            $rng = [System.Random]::new(21)
            $rows = foreach ($i in 1..900) {
                [pscustomobject]@{ Ticket = $i; Month = ([datetime]'2026-01-01').AddMonths($rng.Next(0, 10)).ToString('yyyy-MM'); Team = ('Service Desk', 'Network', 'Server')[$rng.Next(0, 3)]; 'Lead hours' = [math]::Round(2 + 30 * $rng.NextDouble(), 1) }
            }
            New-UDPivotReport -Id 'pivot-chart-settings' -Data $rows -Height 860px -Zones Folded -TimeZone UTC -View @{
                rows = @('Month'); cols = @('Team'); values = @(@{ field = 'Lead hours'; agg = 'sum'; format = 'number:0' })
                display = 'chart'
                chart = @{ type = 'bar'; stacked = $true; referenceLines = @{ average = $true; extremes = $true }; colors = @(@{ name = 'Network'; color = '#7b1fa2' }); tooltip = 'axis'; tooltipShare = $true }
            }
        }
    }
    @{ Section = 'Pivot'; Title = 'Bars and lines'; Text = 'A start view with the chart type combo: the first value, lead hours per month, as bars on the left axis, the second, the tickets, as a line on an axis of its own. Chart settings offers the type as Bars and lines, next to Treemap (treemap), which draws a tile per category.'; Code = {
            $rng = [System.Random]::new(34)
            $rows = foreach ($i in 1..900) {
                [pscustomobject]@{ Ticket = $i; Month = ([datetime]'2026-01-01').AddMonths($rng.Next(0, 10)).ToString('yyyy-MM'); 'Lead hours' = [math]::Round(2 + 30 * $rng.NextDouble(), 1) }
            }
            New-UDPivotReport -Id 'pivot-combo' -Data $rows -Height 760px -Zones Folded -TimeZone UTC -View @{
                rows = @('Month'); values = @(@{ field = 'Lead hours'; agg = 'sum'; format = 'number:0' }, @{ field = 'Ticket'; agg = 'count' })
                display = 'chart'
                chart = @{ type = 'combo' }
            }
        }
    }
    @{ Section = 'Pivot'; Title = 'Shared views and my views'; Text = 'Open Views: shared views from -Templates, the reader''s own under My views. This reader has the role of -AdminRole, so each own view can be published, a loaded shared view saved over (Save, after a question) and shared views deleted; Save as asks before it replaces one of My views; the page shows the $EventData the server would get. On a PSU server -TemplateStore does the storing.'; Code = {
            $rng = [System.Random]::new(21)
            $rows = foreach ($i in 1..400) {
                [pscustomobject]@{ Ticket = $i; Team = ('Service Desk', 'Network', 'Server')[$rng.Next(0, 3)]; Priority = 'P{0}' -f $rng.Next(1, 5); 'Lead hours' = [math]::Round(2 + 30 * $rng.NextDouble(), 1) }
            }
            $perTeam = @{ rows = @('Team'); values = @(@{ field = 'Ticket'; agg = 'count' }) }
            New-UDPivotReport -Id 'pivot-templates' -Data $rows -View $perTeam -Height 560px -TimeZone UTC -Templates @(
                @{ Name = 'Tickets per team'; View = $perTeam }
                @{ Name = 'Lead time per priority'; View = @{ rows = @('Priority'); values = @(@{ field = 'Lead hours'; agg = 'average'; format = 'number:1' }); display = 'chart'; chart = @{ type = 'donut'; labelPosition = 'inside' } } }
                @{ Name = 'My priorities'; Scope = 'user'; Deletable = $true; View = @{ rows = @('Priority'); cols = @('Team'); values = @(@{ field = 'Ticket'; agg = 'count' }) } }
            ) -AdminRole 'Administrator' -UserName 'kim' -Roles 'Administrator' -OnSaveTemplate {
                $json = ConvertTo-UDPivotViewFile -View $EventData.view -Name $EventData.name -SourceId 'pivot-templates'
            } -OnDeleteTemplate {
                # $EventData.scope: user or shared; a shared delete needs the role (check $Roles here)
            } -OnPublishTemplate {
                if ($Roles -notcontains 'Administrator') { return @{ error = 'Only admins can change shared views.' } }
            }
        }
    }
    @{ Section = 'Pivot'; Title = 'Readers'' files with smaller limits'; Text = 'Drop a CSV, JSON or Excel file of your own onto the report, or pick it under Data, Load data. -ImportLimit lowers pivotkit''s limits for files loaded into this report to at most 1 MB and 200 rows: a larger file is refused with a message that names the limit, while the app''s own 300 rows keep pivotkit''s limits. The file is read in the browser and never uploaded.'; Code = {
            $rng = [System.Random]::new(17)
            $rows = foreach ($i in 1..300) {
                [pscustomobject]@{ Ticket = $i; Team = ('Service Desk', 'Network', 'Server')[$rng.Next(0, 3)]; 'Lead hours' = [math]::Round(2 + 30 * $rng.NextDouble(), 1) }
            }
            New-UDPivotReport -Id 'pivot-import-limits' -Data $rows -Height 560px -TimeZone UTC -AllowImport -ImportLimit @{ fileBytes = 1MB; rows = 200 } -View @{
                rows = @('Team'); values = @(@{ field = 'Ticket'; agg = 'count' })
            }
        }
    }
    @{ Section = 'Pivot'; Title = 'Source data for readers'; Text = 'Export, Source data: every row behind the report as CSV or JSON. Customer is removed with Select-Object, so readers never get it; -ExportDataColumn narrows the files further to Ticket and Team: Lead hours stays in the report, the field list and the drill-down panel, but not in Source data or the drill-down''s copies and files.'; Code = {
            $rng = [System.Random]::new(23)
            $tickets = foreach ($i in 1..250) {
                [pscustomobject]@{ Ticket = $i; Team = ('Service Desk', 'Network', 'Server')[$rng.Next(0, 3)]; Customer = 'Customer {0}' -f [char](65 + $rng.Next(0, 5)); 'Lead hours' = [math]::Round(2 + 30 * $rng.NextDouble(), 1) }
            }
            # what readers must not have stays out of -Data: -ExportDataColumn is no access control
            $rows = $tickets | Select-Object -Property Ticket, Team, 'Lead hours'
            New-UDPivotReport -Id 'pivot-source-data' -Data $rows -Height 560px -TimeZone UTC -SettingInfo On -ExportData -ExportDataColumn 'Ticket', 'Team' -View @{
                rows = @('Team'); values = @(@{ field = 'Ticket'; agg = 'count' })
            }
        }
    }
    @{ Section = 'Pivot'; Title = 'CSV for Excel only'; Text = 'The subjects come from strangers, so -NoUnchangedCsv leaves one CSV entry in Export: the one that puts a '' before a text a spreadsheet could run as a formula.'; Code = {
            $rows = foreach ($subject in 'Printer jams', '=1+1', '@anna cannot sign in') {
                [pscustomobject]@{ Subject = $subject; Hours = $subject.Length / 4 }
            }
            New-UDPivotReport -Id 'pivot-csv-excel-only' -Data $rows -Height 460px -TimeZone UTC -NoUnchangedCsv -View @{
                rows = @('Subject'); values = @(@{ field = 'Hours'; agg = 'sum' })
            }
        }
    }
    @{ Section = 'Pivot'; Title = 'A fixed colour per result'; Text = '-ColorMap: Failed is always red and Success always green, wherever they stand in the chart; two colours give one per mode. The field is in Columns, so its names are the series.'; Code = {
            $jobs = foreach ($server in 'srv-01', 'srv-02', 'srv-03', 'srv-04') {
                foreach ($day in 1..12) { [pscustomobject]@{ Server = $server; Day = $day; Result = @('Success', 'Success', 'Warning', 'Success', 'Failed')[($day * [int]$server.Substring(4)) % 5] } }
            }
            New-UDPivotReport -Id 'pivot-colormap' -Data $jobs -Height 560px -Zones Folded -FieldList Collapsed -Tips Off -TimeZone UTC -View @{
                rows = @('Server'); cols = @('Result'); values = @(@{ field = 'Day'; agg = 'count' }); display = 'chart'; chart = @{ type = 'bar'; stacked = $true }
            } -ColorMap @{ Failed = '#c62828', '#e53935'; Warning = '#d97d00', '#fb8c00'; Success = '#157554', '#31bf6a' }
        }
    }
    @{ Section = 'Pivot'; Title = 'Placeholder while the data loads'; Text = 'What New-UDPivotReportPlaceholder shows in New-UDDynamic -LoadingComponent until the report arrives: pivotkit''s own skeleton of the report in its colours, moving unless the reader asked for reduced motion.'; Code = {
            New-UDPivotReportPlaceholder -Height 420px
        }
    }
    @{ Section = 'Pivot'; Title = 'Pivot report in German'; Text = '-Locale de-DE: German labels, numbers and dates; -FieldDefaults gives Lead hours an average with one decimal when it is put into Values.'; Code = {
            $rng = [System.Random]::new(9)
            $rows = foreach ($i in 1..600) {
                [pscustomobject]@{ Ticket = $i; Team = ('Service Desk', 'Netzwerk', 'Server')[$rng.Next(0, 3)]; Kunde = 'Kunde {0}' -f [char](65 + $rng.Next(0, 4)); 'Lead hours' = [math]::Round(2 + 30 * $rng.NextDouble(), 1) }
            }
            New-UDPivotReport -Id 'pivot-german' -Data $rows -Locale de-DE -Height 560px -TimeZone UTC -FieldDefaults @{ 'Lead hours' = @{ Agg = 'average'; Format = 'number:1' } } -View @{
                rows = @('Kunde'); cols = @('Team'); values = @(@{ field = 'Lead hours'; agg = 'average'; format = 'number:1' })
            }
        }
    }
    @{ Section = 'Pivot'; Title = 'Field names and descriptions'; Text = 'Labels, descriptions with a link, the order of Status and the type of Created from a JSON Schema; one description from -FieldDescriptions (as Get-UDPivotSqlColumnDescription returns them), aggregator and format from -FieldDefaults. Hover or tap the "i" next to a field.'; Code = {
            $rng = [System.Random]::new(13)
            $rows = foreach ($i in 1..500) {
                [pscustomobject]@{
                    Id        = 20000 + $i
                    Created   = ([datetime]'2026-10-31').AddDays(-$rng.Next(0, 200)).ToString('yyyy-MM-dd')
                    Team      = ('Service Desk', 'Network', 'Server')[$rng.Next(0, 3)]
                    Status    = ('Open', 'Waiting', 'Closed', 'Closed')[$rng.Next(0, 4)]
                    LeadHours = [math]::Round(2 + 30 * $rng.NextDouble(), 1)
                }
            }
            $schema = @{
                type       = 'object'
                properties = @{
                    Id        = @{ type = 'integer'; title = 'Ticket number' }
                    Created   = @{ type = 'string'; format = 'date'; description = 'The day the customer reported it.' }
                    Status    = @{ type = 'string'; enum = @('Open', 'Waiting', 'Closed'); description = 'Open, waiting for the customer, or closed.' }
                    LeadHours = @{ type = 'number'; title = 'Lead time (h)'; externalDocs = @{ url = 'https://powershell-universal-components.eize.dev/pivot/fields/' } }
                }
            }
            New-UDPivotReport -Id 'pivot-fields' -Data $rows -Schema $schema -Height 560px -TimeZone UTC `
                -FieldDescriptions @{ Team = 'The team the ticket is assigned to.' } `
                -FieldDefaults @{ LeadHours = @{ Agg = 'average'; Format = 'number:1'; Description = 'Hours from creation to closing.' } } `
                -View @{ rows = @('Team'); cols = @('Status'); values = @(@{ field = 'LeadHours'; agg = 'average'; format = 'number:1' }) }
        }
    }
    #endregion
)
