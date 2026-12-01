function Set-UDPivotCachedValue {
    <#
    .SYNOPSIS
        Keeps a value in a runspace-wide cache of the module and drops the entries older than -Minutes,
        so a cache with many keys (one per token) does not grow without end.
    .PARAMETER Cache
        The cache (see Get-UDPivotCachedValue).
    .PARAMETER Key
        The key.
    .PARAMETER Value
        The value.
    .PARAMETER Minutes
        How long an entry is kept.
    .EXAMPLE
        Set-UDPivotCachedValue -Cache $Script:SchemaCache -Key $url -Value $text -Minutes $Script:SchemaCacheMinutes
    #>
    # Changes only the module's own cache in memory, which no caller asks to confirm
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)][hashtable]$Cache,
        [Parameter(Mandatory)][string]$Key,
        [Parameter(Mandatory)][AllowNull()][object]$Value,
        [Parameter(Mandatory)][int]$Minutes
    )
    $now = [datetime]::UtcNow
    foreach ($old in @($Cache.Keys | Where-Object { $Cache[$_].Time -le $now.AddMinutes(-$Minutes) })) { $Cache.Remove($old) }
    $Cache[$Key] = @{ Value = $Value; Time = $now }
}
