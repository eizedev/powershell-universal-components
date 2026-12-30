# Quick start: a small plan with dependencies and a milestone, no database or API needed.
# Deploy as an app's script.
New-UDApp -Title 'Plan' -Content {
    $today = [datetime]::SpecifyKind((Get-Date).Date, 'Unspecified')
    $rows = @(
        [pscustomobject]@{ Id = 1; Name = 'New file server'; Begins = $null; Ends = $null; Phase = $null; After = $null; Area = 'work'; Owner = 'Kim' }
        [pscustomobject]@{ Id = 2; Name = 'Order'; Begins = $today; Ends = $today.AddDays(4); Phase = 1; After = $null; Area = 'work'; Owner = 'Kim' }
        [pscustomobject]@{ Id = 3; Name = 'Set up'; Begins = $today.AddDays(7); Ends = $today.AddDays(11); Phase = 1; After = 2; Area = 'work'; Owner = 'Alex' }
        [pscustomobject]@{ Id = 4; Name = 'Test'; Begins = $today.AddDays(14); Ends = $today.AddDays(16); Phase = 1; After = 3; Area = 'test'; Owner = 'Alex' }
        [pscustomobject]@{ Id = 5; Name = 'In use'; Begins = $today.AddDays(16); Ends = $null; Phase = 1; After = 4; Area = 'test'; Owner = 'Kim' }
    )
    $tasks = $rows | ConvertTo-UDGanttData -Title Name -Start Begins -End Ends -Parent Phase -DependsOn After -Type Area -Details {
        [ordered]@{ Owner = $_.Owner }
    }
    New-UDGantt -Tasks $tasks -Types ([ordered]@{ work = 'Work'; test = 'Test' }) -Search -TypeFilter -Export Xlsx, Json -OnTaskClick {
        Show-UDToast -Message "$($EventData.title): $($EventData.start)"
    }
}
