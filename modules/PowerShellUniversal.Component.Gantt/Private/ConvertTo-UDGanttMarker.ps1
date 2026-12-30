function ConvertTo-UDGanttMarker {
    <#
    .SYNOPSIS
        Dates with a text, for -Markers and -Holidays, as a list the browser keeps in order.
    .PARAMETER InputObject
        A dictionary @{ '2026-12-24' = 'Change freeze' }, dates without a text, or rows with the columns
        Date and Text.
    .PARAMETER Name
        The parameter the value came from, for the error of a value that is no date.
    .EXAMPLE
        ConvertTo-UDGanttMarker -InputObject ([ordered]@{ '2026-12-24' = 'Change freeze' }) -Name Markers
    .OUTPUTS
        System.Management.Automation.PSCustomObject[]
    #>
    [CmdletBinding()]
    [OutputType([pscustomobject[]])]
    param([AllowNull()][object]$InputObject, [Parameter(Mandatory)][string]$Name)
    if ($null -eq $InputObject) { return , @() }
    $pairs = if ($InputObject -is [System.Collections.IDictionary]) {
        foreach ($entry in $InputObject.GetEnumerator()) { [pscustomobject]@{ Date = $entry.Key; Text = $entry.Value } }
    }
    else {
        foreach ($item in @($InputObject)) {
            if ($item -is [datetime] -or $item -is [datetimeoffset] -or $item -is [DateOnly] -or $item -is [string]) { [pscustomobject]@{ Date = $item; Text = '' } }
            else { ConvertTo-PSUComponentData -InputObject $item }
        }
    }
    $list = foreach ($pair in $pairs) {
        $given = Get-PSUComponentField -Row $pair -Map 'Date'
        $date = ConvertTo-UDGanttDate $given
        if (-not $date) { throw (New-UDGanttError ('-{0}: "{1}" is no date. Give a date or ISO 8601 text such as 2026-12-24.' -f $Name, $given) $Name) }
        [pscustomobject]@{ date = $date; text = [string](Get-PSUComponentField -Row $pair -Map 'Text') }
    }
    , @($list)
}
