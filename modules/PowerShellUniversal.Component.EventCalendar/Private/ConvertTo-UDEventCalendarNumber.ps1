function ConvertTo-UDEventCalendarNumber {
    <#
    .SYNOPSIS
        A number of 0 or more from a value of the data, or $null when it is none.
    .DESCRIPTION
        A boolean, an empty value or text, a list, NaN, an infinite and a negative number are none.
    .PARAMETER Value
        The value from the data.
    .EXAMPLE
        ConvertTo-UDEventCalendarNumber '45'
    .OUTPUTS
        System.Double
    #>
    [CmdletBinding()]
    [OutputType([double])]
    param([Parameter(Position = 0)][AllowNull()][object]$Value)
    if ($null -eq $Value -or $Value -is [bool] -or ($Value -is [string] -and -not $Value.Trim())) { return }
    $number = $Value -as [double]
    if ($null -ne $number -and -not [double]::IsNaN($number) -and -not [double]::IsInfinity($number) -and $number -ge 0) { $number }
}
