# The data of the page "Server order", and the checks that compare the answers with it.

# the environments, the rules for a name and an email address and the names that exist are those of a single server; loads Answers.ps1 too
. (Join-Path $PSScriptRoot 'Server.Data.ps1')

#region The sizes, as a SQL query returns them, and the limits the form and the checks share
$serverSizes = @(
    [pscustomobject]@{ Environment = 'Test'; Name = 'Small'; Cpu = 2; MemoryGB = 8 }
    [pscustomobject]@{ Environment = 'Test'; Name = 'Medium'; Cpu = 4; MemoryGB = 16 }
    [pscustomobject]@{ Environment = 'Staging'; Name = 'Medium'; Cpu = 4; MemoryGB = 16 }
    [pscustomobject]@{ Environment = 'Staging'; Name = 'Large'; Cpu = 8; MemoryGB = 32 }
    [pscustomobject]@{ Environment = 'Production'; Name = 'Medium'; Cpu = 4; MemoryGB = 16 }
    [pscustomobject]@{ Environment = 'Production'; Name = 'Large'; Cpu = 8; MemoryGB = 32 }
    [pscustomobject]@{ Environment = 'Production'; Name = 'Extra large'; Cpu = 16; MemoryGB = 64 }
)
$maintenanceWindows = 'Saturday night', 'Sunday morning'
$serverCount = @{ Minimum = 1; Maximum = 5 }
#endregion

function Get-OrderKindError {
    <# .SYNOPSIS Which answers are not of the kind their field asks for. A new field needs a line here, or any answer to it gets through. #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][object]$Answers)
    Get-KindError -Answers $Answers -Kind ([ordered]@{
            owner   = 'One'
            servers = @{ name = 'One'; environment = 'One'; size = 'One'; window = 'One' }
        })
}

function ConvertTo-ServerOrder {
    <# .SYNOPSIS Gives each answer the type it must have, after Get-OrderKindError. One the form does not ask for is $null. #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][object]$Answers)
    [pscustomobject]@{
        owner   = ConvertTo-AnswerText $Answers.owner
        servers = @(foreach ($server in $Answers.servers) {
                $environment = ConvertTo-AnswerText $server.environment
                [pscustomobject]@{
                    name        = ConvertTo-AnswerText $server.name
                    environment = $environment
                    size        = ConvertTo-AnswerText $server.size
                    window      = $environment -eq 'Production' ? (ConvertTo-AnswerText $server.window) : $null
                }
            })
    }
}

function Get-OrderError {
    <# .SYNOPSIS What is wrong with the order. The message about a server stands at the field of its entry. #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][object]$Order)
    if ($Order.owner -notmatch $emailRule.Pattern) { New-UDSurveyError -Field owner -Message $emailRule.PatternMessage }
    if ($Order.servers.Count -lt $serverCount.Minimum -or $Order.servers.Count -gt $serverCount.Maximum) {
        return New-UDSurveyError -Field servers -Message "Order $($serverCount.Minimum) to $($serverCount.Maximum) servers."
    }
    Get-OrderNameError $Order.servers
    for ($index = 0; $index -lt $Order.servers.Count; $index++) {
        $server = $Order.servers[$index]
        if ($server.environment -cnotin $environments) {
            New-UDSurveyError -Field "servers[$index].environment" -Message 'Choose an environment.'
            continue
        }
        $offered = $serverSizes | Where-Object Environment -EQ $server.environment
        if ($server.size -cnotin $offered.Name) { New-UDSurveyError -Field "servers[$index].size" -Message 'Choose a size from the list.' }
        if ($server.environment -eq 'Production' -and $server.window -cnotin $maintenanceWindows) {
            New-UDSurveyError -Field "servers[$index].window" -Message 'Choose a maintenance window.'
        }
    }
}

#region The check of the names
function Get-OrderNameError {
    <# .SYNOPSIS A wrong or taken name, or one that stands twice in this request. #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][object[]]$Servers)
    for ($index = 0; $index -lt $Servers.Count; $index++) {
        $name = $Servers[$index].name
        # the first server of the order with this name
        $first = [array]::IndexOf(@($Servers.name), $name)
        $problem = if ($name -cnotmatch $nameRule.Pattern) { $nameRule.PatternMessage }
        elseif ($name -in $takenNames) { 'This name is taken. Choose another one.' }
        elseif ($first -lt $index) { "Server $($first + 1) has the same name. Choose another one." }
        if ($problem) { New-UDSurveyError -Field "servers[$index].name" -Message $problem }
    }
}
#endregion
