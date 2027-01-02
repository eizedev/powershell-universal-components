function New-UDCommandRunEndpoint {
    <#
    .SYNOPSIS
        The one script PSU runs for a click on any hit of a search: it looks up the hit's -OnClick and runs it.
    .PARAMETER Key
        The app and the palette.
    .EXAMPLE
        New-UDCommandRunEndpoint -Key 'Portal/palette'
    .OUTPUTS
        Endpoint. Its answer is expired when the hit is not (any more) one the reader may run.
    #>
    # describes a script for PSU to register; changes no state, so no ShouldProcess
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    param([Parameter(Mandatory)][string]$Key)
    $code = @'
Import-Module PowerShellUniversal.Component.CommandPalette
{1}$udCommandHit = Invoke-UDCommandPaletteRequest -Key {0} -Source ([string]$EventData.source) -Window $udCommandWindow -Roles $udCommandRoles -Run ([string]$EventData.run)
if (-not $udCommandHit) {{ return 'expired' }}
foreach ($udCommandVariable in @($udCommandHit.Variables.PSBase.Keys)) {{ Set-Variable -Name $udCommandVariable -Value $udCommandHit.Variables[$udCommandVariable] }}
$EventData = $udCommandHit.Event
. ([scriptblock]::Create($udCommandHit.Script))
'@ -f (ConvertTo-UDCommandLiteral $Key), (Get-UDCommandReader)
    [Endpoint][scriptblock]::Create($code)
}
