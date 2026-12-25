function Send-UDTourCommand {
    <#
    .SYNOPSIS
        Sends a command to a component on the reader's page.
    .PARAMETER Id
        The component's id.
    .PARAMETER Action
        What to do, as in the component's controller, such as start.
    .PARAMETER Value
        What the action needs.
    .EXAMPLE
        Send-UDTourCommand -Id 'welcome' -Action start -Value @{ step = 'search' }
    #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][string]$Id, [Parameter(Mandatory)][string]$Action, [hashtable]$Value = @{})
    # JSON text keeps the case of names, and a new id each time lets the same call work twice
    $command = @{ action = $Action; id = [guid]::NewGuid().ToString() } + $Value
    Set-UDElement -Id $Id -Properties @{ command = ConvertTo-Json -InputObject $command -Depth 10 -Compress }
}
