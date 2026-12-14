function ConvertTo-UDEventCalendarText {
    <#
    .SYNOPSIS
        A detail value as text: dates as yyyy-MM-dd HH:mm, everything else as PowerShell writes it.
    .PARAMETER Value
        The value.
    .EXAMPLE
        ConvertTo-UDEventCalendarText (Get-Date)
    .OUTPUTS
        System.String
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param([Parameter(Position = 0)][AllowNull()][object]$Value)
    if ($Value -is [datetime] -or $Value -is [datetimeoffset]) { return $Value.ToString('yyyy-MM-dd HH:mm', [cultureinfo]::InvariantCulture) }
    [string]$Value
}
