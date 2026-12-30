<#
    Examples of the Gantt pages (docs/gantt/), in the format of examples.ps1: Build-Site.ps1 runs each block
    with the real New-UDGantt. The dates follow the day of the build, so "today" stays inside the plans.
#>

@(
    #region Gantt
    @{ Section = 'Gantt'; Title = 'What has to happen before the new cluster goes live?'; Text = 'A migration in phases. Each step waits for the one before it. Click a step for its details, or switch to the roadmap for the phases alone.'; Code = {
            # Monday of this week, without a time zone: the same days for every reader
            $today = [datetime]::SpecifyKind((Get-Date).Date, 'Unspecified')
            $monday = $today.AddDays(-(([int]$today.DayOfWeek + 6) % 7))
            $steps = @(
                [pscustomobject]@{ Id = 'prepare'; Title = 'Preparation' }
                [pscustomobject]@{ Id = 'list'; Parent = 'prepare'; Title = 'List servers and shares'; Type = 'plan'; Start = $monday.AddDays(-14); End = $monday.AddDays(-10); Progress = 100; Owner = 'Kim Vogt' }
                [pscustomobject]@{ Id = 'order'; Parent = 'prepare'; Title = 'Order the hardware'; Type = 'plan'; Start = $monday.AddDays(-7); End = $monday.AddDays(4); Progress = 60; Owner = 'Alex Roth'; DependsOn = 'list' }
                [pscustomobject]@{ Id = 'build'; Title = 'Build' }
                [pscustomobject]@{ Id = 'cluster'; Parent = 'build'; Title = 'Set up the cluster'; Type = 'work'; Start = $monday.AddDays(7); End = $monday.AddDays(16); Progress = 0; Owner = 'Sam Lind'; DependsOn = 'order' }
                [pscustomobject]@{ Id = 'test'; Parent = 'build'; Title = 'Failover test'; Type = 'test'; Start = $monday.AddDays(17); End = $monday.AddDays(18); Progress = 0; Owner = 'Sam Lind'; DependsOn = 'cluster' }
                [pscustomobject]@{ Id = 'move'; Title = 'Migration' }
                [pscustomobject]@{ Id = 'files'; Parent = 'move'; Title = 'Move the file servers'; Type = 'work'; Start = $monday.AddDays(21); End = $monday.AddDays(27); Progress = 0; Owner = 'Noa Berg'; DependsOn = 'test' }
                [pscustomobject]@{ Id = 'sql'; Parent = 'move'; Title = 'Move the databases'; Type = 'work'; Start = $monday.AddDays(23); End = $monday.AddDays(32); Progress = 0; Owner = 'Alex Roth'; DependsOn = 'test' }
                [pscustomobject]@{ Id = 'live'; Parent = 'move'; Title = 'The new cluster is live'; Type = 'test'; Start = $monday.AddDays(35); Owner = 'Kim Vogt'; DependsOn = 'files', 'sql' }
            )
            $tasks = $steps | ConvertTo-UDGanttData -Fields Owner -Details { [ordered]@{ Owner = $_.Owner } }
            New-UDGantt -Tasks $tasks -Types ([ordered]@{ plan = 'Planning'; work = 'Work'; test = 'Test' }) -Columns title, Owner `
                -Markers @{ $monday.AddDays(30) = 'Change freeze' } -Search -TypeFilter -Export Xlsx, Json -Locale en-GB -Height 560px
        }
    }
    @{ Section = 'Gantt'; Title = 'What is planned for the next quarters?'; Text = 'A roadmap: one row per initiative, wide bars and quarters. The table shows the budget as money.'; Code = {
            $today = Get-Date
            $quarter = [datetime]::new($today.Year, 3 * [math]::Floor(($today.Month - 1) / 3) + 1, 1)
            $initiatives = @(
                [pscustomobject]@{ Id = 1; Title = 'One sign-in for everything'; Type = 'security'; From = -3; Months = 8; Progress = 60; Budget = 120000 }
                [pscustomobject]@{ Id = 2; Title = 'New server platform'; Type = 'platform'; From = -1; Months = 9; Progress = 35; Budget = 310000 }
                [pscustomobject]@{ Id = 3; Title = 'Self-service for the departments'; Type = 'service'; From = 2; Months = 8; Progress = 5; Budget = 95000 }
                [pscustomobject]@{ Id = 4; Title = 'Workplace refresh'; Type = 'service'; From = 5; Months = 7; Progress = 0; Budget = 260000 }
            )
            $tasks = $initiatives | ConvertTo-UDGanttData -Start { $quarter.AddMonths($_.From) } -End { $quarter.AddMonths($_.From + $_.Months).AddDays(-1) } -Fields Budget
            New-UDGantt -Tasks $tasks -Views Roadmap -Types ([ordered]@{ security = 'Security'; platform = 'Platform'; service = 'Service' }) -TypeFilter -NoPanel -Locale en-GB -Height 380px `
                -Columns ([ordered]@{ title = @{ label = 'Initiative'; width = 230 }; budget = @{ label = 'Budget'; align = 'end'; format = 'currency:EUR' } })
        }
    }
    @{ Section = 'Gantt'; Title = 'Which ring gets the update when?'; Text = 'Click a ring. The panel shows a text, a link, a list, a table and a button.'; Code = {
            $today = [datetime]::SpecifyKind((Get-Date).Date, 'Unspecified')
            $rings = @(
                [pscustomobject]@{ Id = 'r0'; Title = 'Ring 0: IT'; Start = $today.AddDays(-6); End = $today.AddDays(-2); Progress = 100; Change = 'CHG0041870'; Sites = , 'Headquarters'; Devices = 40 }
                [pscustomobject]@{ Id = 'r1'; Title = 'Ring 1: pilot users'; Start = $today.AddDays(-1); End = $today.AddDays(3); Progress = 40; Change = 'CHG0041871'; Sites = 'Headquarters', 'Harbour office'; Devices = 160 }
                [pscustomobject]@{ Id = 'r2'; Title = 'Ring 2: offices'; Start = $today.AddDays(6); End = $today.AddDays(12); Progress = 0; Change = 'CHG0041872'; Sites = 'Headquarters', 'Harbour office', 'Hill office'; Devices = 900 }
            )
            $tasks = $rings | ConvertTo-UDGanttData -Details {
                $ring = $_
                [ordered]@{
                    Goal    = 'Every device of the ring runs the new version.'
                    Ticket  = @{ text = $ring.Change; url = "/changes/$([uri]::EscapeDataString($ring.Change))" }
                    Steps   = 'Announce', 'Install at night', 'Check the errors'
                    Sites   = $ring.Sites | ForEach-Object { [pscustomobject]@{ Site = $_; Devices = [int]($ring.Devices / $ring.Sites.Count) } }
                    Restart = @{ text = 'Restart the late ones'; action = 'restart' }
                }
            }
            New-UDGantt -Tasks $tasks -Views Plan -Scale Day -HighlightWeekend -Columns title -Locale en-GB -Height 520px `
                -Actions ([ordered]@{ report = 'Report' }) -OnAction { Show-UDToast -Message "$($EventData.action): $($EventData.task.title)" }
        }
    }
    @{ Section = 'Gantt'; Title = 'What if the hardware comes a week later?'; Text = 'Drag "Deliver the hardware" to the right: a sign marks the step that would now start too early. Pull the ends of a bar, draw a dependency from the point at its end, or click a step and choose Edit. On this page the chart shows the $EventData the script would get.'; Code = {
            $today = [datetime]::SpecifyKind((Get-Date).Date, 'Unspecified')
            $steps = @(
                [pscustomobject]@{ Id = 'deliver'; Title = 'Deliver the hardware'; Start = $today.AddDays(-2); End = $today.AddDays(4); Progress = 20 }
                [pscustomobject]@{ Id = 'mount'; Title = 'Mount and cable'; Start = $today.AddDays(5); End = $today.AddDays(8); Progress = 0; DependsOn = 'deliver' }
                [pscustomobject]@{ Id = 'install'; Title = 'Install the hosts'; Start = $today.AddDays(9); End = $today.AddDays(14); Progress = 0; DependsOn = 'mount' }
                [pscustomobject]@{ Id = 'ready'; Title = 'Ready for tests'; Start = $today.AddDays(15); DependsOn = 'install' }
            )
            New-UDGantt -Id 'delivery' -Tasks ($steps | ConvertTo-UDGanttData) -Views Plan -Columns title, start, end -Locale en-GB -Height 420px -OnChange {
                # your own commands, which check every id they get
                $ErrorActionPreference = 'Stop'
                Save-Step -Changes $EventData.changes
            } -OnCreate {
                $ErrorActionPreference = 'Stop'
                Add-Step -Data $EventData
            } -OnDelete {
                $ErrorActionPreference = 'Stop'
                Remove-Step -Data $EventData
            } -OnLinkChange {
                $ErrorActionPreference = 'Stop'
                Save-StepLink -Data $EventData
            }
        }
    }
    @{ Section = 'Gantt'; Title = 'How does a plan take my app''s colours?'; Text = 'Two type colours, square corners and lower rows, set with -Style for this chart only.'; Code = {
            $today = [datetime]::SpecifyKind((Get-Date).Date, 'Unspecified')
            $steps = @(
                [pscustomobject]@{ Id = 1; Title = 'Design'; Type = 'concept'; Start = $today.AddDays(-9); End = $today.AddDays(1); Progress = 80 }
                [pscustomobject]@{ Id = 2; Title = 'Development'; Type = 'code'; Start = $today.AddDays(-1); End = $today.AddDays(16); Progress = 15 }
                [pscustomobject]@{ Id = 3; Title = 'Training'; Type = 'concept'; Start = $today.AddDays(14); End = $today.AddDays(20); Progress = 0 }
                [pscustomobject]@{ Id = 4; Title = 'Release'; Type = 'code'; Start = $today.AddDays(21) }
            )
            New-UDGantt -Tasks ($steps | ConvertTo-UDGanttData) -Views Plan -NoPanel -Locale en-GB -Height 300px -Types ([ordered]@{ concept = 'Concept'; code = 'Code' }) -TypeFilter `
                -Style @{ '--psu-gantt-type-1' = '#7b1fa2'; '--psu-gantt-type-2' = '#00838f'; '--psu-gantt-bar-radius' = '0px'; '--psu-gantt-row-height' = '32px' }
        }
    }
    @{ Section = 'Gantt'; Title = 'How does a type keep its colour in every plan?'; Text = 'Backup is always blue and Patch always orange, whatever the order of the types.'; Code = {
            $today = [datetime]::SpecifyKind((Get-Date).Date, 'Unspecified')
            $colors = @{ Backup = '#1771be', '#71b7ff'; Patch = '#d97d00', '#ffbc82' }    # light, dark; share it in the app
            $steps = @(
                [pscustomobject]@{ Id = 1; Title = 'Patch ring 1'; Type = 'Patch'; Start = $today.AddDays(-6); End = $today.AddDays(2); Progress = 70 }
                [pscustomobject]@{ Id = 2; Title = 'Move the mail backup'; Type = 'Backup'; Start = $today.AddDays(-1); End = $today.AddDays(9); Progress = 20 }
                [pscustomobject]@{ Id = 3; Title = 'Patch ring 2'; Type = 'Patch'; Start = $today.AddDays(8); End = $today.AddDays(16); Progress = 0 }
            )
            New-UDGantt -Tasks ($steps | ConvertTo-UDGanttData) -Views Plan -NoPanel -Locale en-GB -Height 260px -TypeFilter -ColorMap $colors
        }
    }
    #endregion
)
