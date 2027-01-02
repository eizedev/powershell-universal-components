function Use-UDCommandState {
    <#
    .SYNOPSIS
        Runs a short script with the shared tables while no other runspace changes them.
    .PARAMETER Script
        Gets the tables as its first argument. It must not wait for anything.
    .PARAMETER ArgumentList
        More arguments for it.
    .EXAMPLE
        Use-UDCommandState { param($State, $Id) $State.Running.Remove($Id) } $id
    .OUTPUTS
        What the script returns.
    #>
    [CmdletBinding()]
    param([Parameter(Mandatory, Position = 0)][scriptblock]$Script, [Parameter(Position = 1, ValueFromRemainingArguments)][object[]]$ArgumentList)
    $state = Get-UDCommandState
    [System.Threading.Monitor]::Enter($state)
    try { & $Script $state @ArgumentList }
    finally { [System.Threading.Monitor]::Exit($state) }
}
