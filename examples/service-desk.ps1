# Why did the tickets go up? Tickets per day and team, their cause after a click, and the list below.
# The data is made up, for the last five weeks.
#
# Modules to install from the PowerShell Gallery:
# - PowerShellUniversal.Component.ECharts
#
# How the parts work together:
# - Select a range in the chart (-Brush): -OnSelect stores its first and last day in $Session, which belongs to one
#   reader, and Sync-UDElement draws the table below again.
# - Click a bar: -OnClick opens a modal with the causes of that day, the most frequent first.

$en = [cultureinfo]::GetCultureInfo('en-GB')
$random = [System.Random]::new(5)
$teams = [ordered]@{ 'Service desk' = 15; Network = 7; Workplace = 9; Servers = 6 }
$titles = @{
    VPN      = 'VPN connection drops after a few minutes', 'VPN client asks for the password again', 'No connection from home office', 'VPN: certificate not trusted'
    Mail     = 'Mailbox is full', 'Cannot open a shared mailbox', 'Out of office reply not sent'
    Printer  = 'Printer on the second floor offline', 'Badge printing does not work', 'Paper jam in printer P-204'
    Account  = 'Account locked', 'New employee needs access', 'Password expired'
    Software = 'Please install Visio', 'Excel add-in missing after the update', 'Licence for the PDF editor'
    Hardware = 'Docking station not detected', 'Laptop battery empty after an hour', 'Second monitor stays black'
}
$common = 'Account', 'Mail', 'Software', 'Hardware', 'Printer', 'VPN', 'Account', 'Mail', 'Software'
$monday = (Get-Date).Date.AddDays(-(([int](Get-Date).DayOfWeek + 6) % 7))
# five weeks; in the fourth one a VPN certificate expires on Tuesday, and every team feels it
$tickets = @(foreach ($offset in -35..-1) {
        $day = $monday.AddDays($offset); $weekday = ($offset + 35) % 7
        $vpn = if ([math]::Floor(($offset + 35) / 7) -eq 3) { 0.3, 1.7, 2.5, 1.9, 0.9, 0, 0 } else { 0, 0, 0, 0, 0, 0, 0 }
        foreach ($team in $teams.Keys) {
            $base = $teams[$team] * $(if ($weekday -ge 5) { 0.15 } elseif ($weekday -eq 0) { 1.25 } else { 1 })
            $count = [math]::Max(0, [math]::Round($base * (0.8 + 0.4 * $random.NextDouble())))
            $extra = [math]::Round($teams[$team] * $vpn[$weekday] * (0.9 + 0.2 * $random.NextDouble()))
            for ($i = 0; $i -lt $count + $extra; $i++) {
                $category = $i -ge $count ? 'VPN' : $common[$random.Next($common.Count)]
                [pscustomobject]@{
                    Opened = $day.AddMinutes(420 + $random.Next(600)); Day = $day.ToString('d MMM', $en); Team = $team; Category = $category
                    Title = $titles[$category][$random.Next($titles[$category].Count)]
                    State = $offset -gt -4 -and $random.Next(3) ? 'Open' : 'Solved'
                }
            }
        }
    }) | Sort-Object Opened
$days = @(-35..-1 | ForEach-Object { $monday.AddDays($_).ToString('d MMM', $en) })
$perDay = @(foreach ($day in $days) {
        foreach ($team in $teams.Keys) {
            [pscustomobject]@{ Day = $day; Team = $team; Tickets = @($tickets | Where-Object { $_.Day -eq $day -and $_.Team -eq $team }).Count }
        }
    })

New-UDApp -Title 'Service desk' -Pages @(
    New-UDPage -Name 'Service desk' -Url '/tickets' -DefaultHomePage -Content {
        New-UDCard -Title 'Why did the tickets go up?' -Content {
            New-UDEChart -Data $perDay -Type bar -X Day -Y Tickets -GroupBy Team -Stacked `
                -Height 380px -Brush -OnSelect {
                $Session:From = $EventData.from; $Session:To = $EventData.to
                Sync-UDElement -Id 'list'
            } -OnClick {
                $day = $EventData.row.Day
                $ofDay = @($tickets | Where-Object Day -EQ $day)
                $causes = @($ofDay | Group-Object Category | ForEach-Object { [pscustomobject]@{ Category = $_.Name; Tickets = $_.Count } })
                $top = $causes | Sort-Object Tickets -Descending | Select-Object -First 1
                Show-UDModal -FullWidth -MaxWidth md -Header { New-UDTypography -Variant h6 -Text "What came in on $($day)?" } -Content {
                    New-UDTypography -Text "$($ofDay.Count) tickets, $($top.Tickets) of them about $($top.Category)."
                    New-UDEChart -Id 'causes' -Data $causes -Type pareto -X Category -Y Tickets -YTitle 'Tickets' -Height 400px
                } -Footer { New-UDButton -Text 'Close' -Variant text -OnClick { Hide-UDModal } }
            }
        }
        New-UDDynamic -Id 'list' -Content {
            $from = if ($Session:From) { $days.IndexOf($Session:From) } else { 0 }
            $to = if ($Session:To) { $days.IndexOf($Session:To) } else { $days.Count - 1 }
            $range = $days[$from..$to]
            $rows = @($tickets | Where-Object Day -In $range |
                    Select-Object @{ n = 'Opened'; e = { $_.Opened.ToString('d MMM HH:mm', $en) } }, Team, Category, Title, State)
            New-UDTable -Id 'tickets' -Title "$($rows.Count) tickets from $($range[0]) to $($range[-1])" -Data $rows -PageSize 5 -ShowPagination `
                -ShowSort -Dense -Columns @(
                New-UDTableColumn -Property Opened -Title 'Opened'
                New-UDTableColumn -Property Team -Title 'Team'
                New-UDTableColumn -Property Category -Title 'Category'
                New-UDTableColumn -Property Title -Title 'Title'
                New-UDTableColumn -Property State -Title 'State'
            )
        }
    }
)
