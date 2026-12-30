# The delivery is late: what does that move? The plan of a data-centre move with dependencies.
# The data is made up, for January and February 2027.
#
# Modules to install from the PowerShell Gallery:
# - PowerShellUniversal.Component.Gantt
#
# How the parts work together:
# - ConvertTo-UDGanttData turns any list of objects into tasks. Parent makes groups, DependsOn draws the links.
# - Drag "Delivery of the servers" to the right: the next task warns that it starts too early.
# - -OnChange gets what a reader moved, and PowerShell can save it.

$monday = [datetime]'2027-01-11'
# First and Last count the days from that Monday. A group has none: it lasts as long as its tasks.
$steps = @'
Id,Title,Parent,First,Last,DependsOn,Progress,Owner
prepare,Prepare,,,,,,Data centre
racks,Set up the racks,prepare,0,4,,100,Data centre
delivery,Delivery of the servers,prepare,4,9,,40,Purchasing
build,Build,,,,,,Server team
mount,Mount and cable,build,10,14,delivery,0,Data centre
install,Install the hosts,build,18,24,mount,0,Server team
switch,Move,,,,,,Operations
copy,Move the virtual machines,switch,25,37,install,0,Operations
old,Return the old servers,switch,39,46,copy,0,Purchasing
'@ | ConvertFrom-Csv | ForEach-Object {
    [pscustomobject]@{
        Id = $_.Id; Title = $_.Title; Owner = $_.Owner
        Parent = $_.Parent ? $_.Parent : $null; DependsOn = $_.DependsOn ? $_.DependsOn : $null
        Start = $_.First ? $monday.AddDays([int]$_.First) : $null; End = $_.Last ? $monday.AddDays([int]$_.Last) : $null
        Progress = $_.Progress ? [int]$_.Progress : $null
    }
}
$tasks = $steps | ConvertTo-UDGanttData -Details { [ordered]@{ Owner = $_.Owner } }
New-UDApp -Title 'Data-centre move' -Pages @(
    New-UDPage -Name 'Data-centre move' -Url '/plan' -DefaultHomePage -Content {
        New-UDElement -Tag div -Attributes @{ style = @{ padding = '16px 8px' } } -Content {
            New-UDGantt -Id 'move' -Tasks $tasks -Date $monday -Locale en-GB -Columns title, start, end -Export Xlsx, Csv -HighlightWeekend `
                -Height 620px `
                -OnChange {
                # This example only shows a message. Save the changes here, once you have checked that this reader may make them.
                # The values come from the browser: pass them to a database as parameters, never as part of the query.
                Show-UDToast -Message "Changed tasks: $(@($EventData.changes).Count)" -Duration 3000 -Position bottomLeft
            }
        }
    }
)
