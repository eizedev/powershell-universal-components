function Get-UDCommandHit {
    <#
    .SYNOPSIS
        The script of the hit a reader chose, when it belongs to what their window shows and they may run it.
    .PARAMETER Window
        The window, with the app and the palette.
    .PARAMETER Source
        The source's name.
    .PARAMETER Run
        The number the hit came with.
    .PARAMETER Roles
        The reader's roles.
    .EXAMPLE
        Get-UDCommandHit -Window $window -Source 'Servers' -Run $EventData.run -Roles $Roles
    .OUTPUTS
        System.Collections.Hashtable with Script, Variables, Role and Event. Nothing when the number is not valid (any more).
    #>
    [CmdletBinding()]
    [OutputType([hashtable])]
    param([Parameter(Mandatory)][string]$Window, [Parameter(Mandatory)][AllowEmptyString()][string]$Source, [AllowEmptyString()][AllowNull()][string]$Run, [AllowNull()][AllowEmptyCollection()][string[]]$Roles)
    if ($Run -notmatch '^(?<search>[0-9a-f]{32}):(?<number>[0-9]{1,5})$') { return }
    $hit = Use-UDCommandState {
        param($State, $Window, $Source, $Search, $Number)
        $shown = $State.Windows[$Window]
        $one = if ($shown) { $shown.Sources[$Source] }
        # only the next search cleans up
        if ($one -and $one.Saved -lt [datetime]::UtcNow.AddHours(-1)) { $shown.Sources.Remove($Source); return }
        if ($one -and $one.Search -eq $Search -and $Number -lt $one.Scripts.Count) { $one.Scripts[$Number] }
    } $Window $Source $Matches.search ([int]$Matches.number)
    if ($hit) {
        foreach ($role in $hit.Role) { if (-not (Test-UDCommandRole -Role $role -Roles $Roles)) { return } }
        $hit
    }
}
