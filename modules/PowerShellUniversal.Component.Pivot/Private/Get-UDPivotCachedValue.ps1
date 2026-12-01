function Get-UDPivotCachedValue {
    <#
    .SYNOPSIS
        A value a runspace-wide cache of the module holds for a key, while it is younger than -Minutes.
    .DESCRIPTION
        The caches are hashtables of @{ Value; Time } per key ($Script:SchemaCache,
        $Script:NamedViewCache); Set-UDPivotCachedValue writes them. An older entry counts as missing.
    .PARAMETER Cache
        The cache.
    .PARAMETER Key
        The key.
    .PARAMETER Minutes
        How long an entry is kept.
    .EXAMPLE
        $text = Get-UDPivotCachedValue -Cache $Script:SchemaCache -Key $url -Minutes $Script:SchemaCacheMinutes
    .OUTPUTS
        The value, or nothing.
    #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][hashtable]$Cache, [Parameter(Mandatory)][string]$Key, [Parameter(Mandatory)][int]$Minutes)
    $entry = $Cache[$Key]
    if ($entry -and $entry.Time -gt [datetime]::UtcNow.AddMinutes(-$Minutes)) { $entry.Value }
}
