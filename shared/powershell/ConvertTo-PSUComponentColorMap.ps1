function ConvertTo-PSUComponentColorMap {
    <#
    .SYNOPSIS
        Turns -ColorMap into the list a component reads ({ name, light, dark }), checks the colours and
        warns about names the data does not have.
    .DESCRIPTION
        A list instead of the dictionary itself: PSU's serializer camelCases dictionary keys, which would
        change the names.
    .PARAMETER ColorMap
        The dictionary the app gave: a name with one colour, or with two (light, dark).
    .PARAMETER Known
        The names the data has. Without any, no name is reported.
    .PARAMETER Command
        The public command, for the messages.
    .PARAMETER Kind
        What the names are, singular and plural, for the warning.
    .EXAMPLE
        ConvertTo-PSUComponentColorMap -ColorMap @{ Failed = '#E3000F' } -Known $names -Command New-UDEventCalendar -Kind 'type', 'types'
    .OUTPUTS
        System.Management.Automation.PSCustomObject[]
    #>
    [CmdletBinding()]
    [OutputType([object[]])]
    param(
        [Parameter(Mandatory)][System.Collections.IDictionary]$ColorMap,
        [AllowNull()][AllowEmptyCollection()][string[]]$Known,
        [Parameter(Mandatory)][string]$Command,
        [ValidateCount(2, 2)][string[]]$Kind = @('category', 'categories')
    )
    $names = [System.Collections.Generic.HashSet[string]]::new([System.StringComparer]::OrdinalIgnoreCase)
    foreach ($name in $Known) { if ($name) { [void]$names.Add($name) } }
    $out = foreach ($key in $ColorMap.Keys) {
        $colors = @($ColorMap[$key])
        if ($colors.Count -lt 1 -or $colors.Count -gt 2 -or @($colors | Where-Object { -not (Test-PSUComponentColor -Value $_) }).Count) {
            throw "${Command}: -ColorMap '$key' needs one colour or two (light, dark), e.g. '#E3000F' or '#E3000F', '#FF6B6B'."
        }
        [pscustomobject]@{ name = [string]$key; light = $colors[0].Trim(); dark = $colors[-1].Trim() }
    }
    $unknown = @($ColorMap.Keys | Where-Object { -not $names.Contains([string]$_) })
    if ($unknown.Count -and $names.Count) {
        $list = @($names | Sort-Object | Select-Object -First 20)
        $more = if ($names.Count -gt 20) { ', ...' } else { '' }
        $plural = $Kind[1].Substring(0, 1).ToUpperInvariant() + $Kind[1].Substring(1)
        Write-Warning ('{0}: -ColorMap names {1}, which no {2} of the data has. {3}: {4}{5}' -f $Command, ($unknown -join ', '), $Kind[0], $plural, ($list -join ', '), $more)
    }
    , @($out)
}
