function Register-UDCommandEndpoint {
    <#
    .SYNOPSIS
        Registers a script with PSU, with its variables and for its roles.
    .DESCRIPTION
        PSU takes the values of the variables a script names from the command it gets. With -Variables that is this function,
        which sets them first.
    .PARAMETER UdCommandScript
        The script, as PSU's Endpoint. The names of the parameters are long, so that they are never those of the app's variables.
    .PARAMETER UdCommandId
        Its id. A second script with the same id takes the place of the first.
    .PARAMETER UdCommandCaller
        The $PSCmdlet of the command the app called, to take the variables from there.
    .PARAMETER UdCommandVariables
        The values to take in its place.
    .PARAMETER UdCommandRole
        The roles that may run it. PSU refuses everybody else.
    .EXAMPLE
        Register-UDCommandEndpoint -UdCommandScript $OnClick -UdCommandId 'palette-item0' -UdCommandVariables $item.variables
    .OUTPUTS
        None
    #>
    [CmdletBinding()]
    [OutputType([void])]
    param([Parameter(Mandatory)][object]$UdCommandScript, [Parameter(Mandatory)][string]$UdCommandId, [System.Management.Automation.PSCmdlet]$UdCommandCaller, [hashtable]$UdCommandVariables, [string[]]$UdCommandRole)
    if (-not $UdCommandCaller) { $UdCommandCaller = $PSCmdlet }
    foreach ($udCommandVariable in @($UdCommandVariables.PSBase.Keys)) { if ($udCommandVariable) { Set-Variable -Name $udCommandVariable -Value $UdCommandVariables[$udCommandVariable] } }
    if ($UdCommandRole) { $null = $UdCommandScript.Register($UdCommandId, $UdCommandRole, $UdCommandCaller) } else { $null = $UdCommandScript.Register($UdCommandId, $UdCommandCaller) }
}
