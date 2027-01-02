function New-UDCommandSearchEndpoint {
    <#
    .SYNOPSIS
        The script PSU runs for a search of one source: the app's own, inside the limits of the palette.
    .DESCRIPTION
        It gives Invoke-RestMethod and Invoke-WebRequest the palette's -SearchTimeout as their own, unless the app's script
        names one: for the connection, and for a server that stops in the middle of its answer. Without it such a server would
        hold a place for searches for minutes.
    .PARAMETER Source
        The source from New-UDCommandSource.
    .PARAMETER Setting
        The palette's Key, MaxConcurrentSearches, MaxSearchesPerSource, SearchTimeout and NoThreadIncrease.
    .EXAMPLE
        New-UDCommandSearchEndpoint -Source $source -Setting $setting
    .OUTPUTS
        Endpoint
    #>
    # describes a script for PSU to register; changes no state, so no ShouldProcess
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    param([Parameter(Mandatory)][hashtable]$Source, [Parameter(Mandatory)][hashtable]$Setting)
    $code = @'
Import-Module PowerShellUniversal.Component.CommandPalette
$PSDefaultParameterValues = $PSDefaultParameterValues.Clone()
foreach ($udCommandName in 'Invoke-RestMethod:TimeoutSec', 'Invoke-WebRequest:TimeoutSec', 'Invoke-RestMethod:OperationTimeoutSeconds', 'Invoke-WebRequest:OperationTimeoutSeconds') {{
    if (-not $PSDefaultParameterValues.Contains($udCommandName)) {{ $PSDefaultParameterValues[$udCommandName] = {4} }}
}}
{7}$EventData = [pscustomobject]@{{ Search = ([string]$EventData.text) -replace '^>'; Page = 0; PageSize = {5} }}
Invoke-UDCommandPaletteRequest -Key {0} -Source {1} -MaxConcurrentSearches {2} -MaxSearchesPerSource {3} -SearchTimeout {4} -PageSize {5} -NoThreadIncrease:{8} -Window $udCommandWindow -Roles $udCommandRoles -Search {{
{6}
}}
'@ -f (ConvertTo-UDCommandLiteral $Setting.Key), (ConvertTo-UDCommandLiteral $Source.name), $Setting.MaxConcurrentSearches, $Setting.MaxSearchesPerSource, $Setting.SearchTimeout, $Source.pageSize, [string]$Source.onSearch.GetScriptBlock(), (Get-UDCommandReader), $(if ($Setting.NoThreadIncrease) { '$true' } else { '$false' })
    [Endpoint][scriptblock]::Create($code)
}
