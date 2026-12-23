function ConvertTo-UDSurveyFieldValue {
    <#
    .SYNOPSIS
        A preset value or a limit of a field in the form its type has in the JSON.
    .DESCRIPTION
        A date or text such as 2026-12-24 becomes yyyy-MM-dd or yyyy-MM-ddTHH:mm, a number from a CSV
        file a number.
    .PARAMETER Value
        The value.
    .PARAMETER Type
        The field's type.
    .PARAMETER Parameter
        The parameter it came from, for messages.
    .EXAMPLE
        ConvertTo-UDSurveyFieldValue -Value (Get-Date) -Type Date -Parameter Value
    .OUTPUTS
        The value, or $null when there is none.
    #>
    [CmdletBinding()]
    param([AllowNull()][object]$Value, [Parameter(Mandatory)][string]$Type, [Parameter(Mandatory)][string]$Parameter)

    if ($null -eq $Value -or $Value -is [DBNull] -or ($Value -is [string] -and $Value -eq '')) { return $null }
    $culture = [cultureinfo]::InvariantCulture
    try {
        switch ($Type) {
            { $_ -in 'Date', 'DateTime' } {
                $date = $Value -is [datetimeoffset] ? $Value.DateTime : [datetime]::Parse([string]($Value -is [datetime] ? $Value.ToString('s') : $Value), $culture)
                return $date.ToString(($Type -eq 'Date' ? 'yyyy-MM-dd' : 'yyyy-MM-ddTHH:mm'), $culture)
            }
            { $_ -in 'Number', 'Slider' } { return ($Value -is [string]) ? [double]::Parse($Value, $culture) : (ConvertTo-UDSurveyValue $Value) }
            'Switch' { return ($Value -is [string]) ? [bool]::Parse($Value) : [bool]$Value }
            { $_ -in 'MultiSelect', 'Checkbox' } { return , @(foreach ($item in $Value) { ConvertTo-UDSurveyValue $item }) }
            default { return ConvertTo-UDSurveyValue $Value }
        }
    }
    catch { Stop-UDSurvey -Id 'Value' -Message ('-{0} "{1}" does not fit a field of type {2}.' -f $Parameter, $Value, $Type) }
}
