function ConvertTo-UDSurveyOption {
    <#
    .SYNOPSIS
        Options of a choice field as SurveyJS choices.
    .DESCRIPTION
        Takes plain values, New-UDSelectOption, or rows with the columns -ValueProperty and
        -LabelProperty. Only value and label leave the server. A list script carries this function's text
        with it (Register-UDSurveyEndpoint), so of the module it uses only Test-UDSurveyReservedName, which goes along.
    .PARAMETER Option
        The options.
    .PARAMETER ValueProperty
        The column with the value.
    .PARAMETER LabelProperty
        The column with the label. Default: the value.
    .EXAMPLE
        ConvertTo-UDSurveyOption -Option 'Test', (New-UDSelectOption -Name 'Production' -Value 'prod')
    .OUTPUTS
        The choices, one by one: a value, or a dictionary with value and text.
    #>
    [CmdletBinding()]
    param([AllowNull()][object[]]$Option, [string]$ValueProperty, [string]$LabelProperty)

    $plain = {
        param($value)
        if ($value -is [datetime]) { return $value.ToString(($value.TimeOfDay.Ticks ? 'yyyy-MM-ddTHH:mm' : 'yyyy-MM-dd'), [cultureinfo]::InvariantCulture) }
        if ($value -is [bool] -or ($value -is [ValueType] -and $value -isnot [enum] -and $value -as [decimal] -is [decimal] -and $value -isnot [char])) { return $value }
        [string]$value
    }
    $read = {
        param($row, $name)
        if ($row -is [System.Collections.IDictionary]) { if ($row.Contains($name)) { return $row[$name] } }
        elseif ($row.PSObject.Properties[$name]) { return $row.PSObject.Properties[$name].Value }
        $problem = [System.ArgumentException]::new(('An option has no {0}. Return values, New-UDSelectOption, or rows together with -ValueProperty and -LabelProperty.' -f $name))
        throw [System.Management.Automation.ErrorRecord]::new($problem, 'UDSurvey.Options', 'InvalidArgument', $null)
    }
    $check = {
        param($value)
        if (-not (Test-UDSurveyReservedName $value)) { return $value }
        $problem = [System.ArgumentException]::new(('The value of an option cannot be "{0}": JavaScript keeps this name for itself.' -f $value))
        throw [System.Management.Automation.ErrorRecord]::new($problem, 'UDSurvey.Options', 'InvalidArgument', $null)
    }
    foreach ($item in $Option) {
        if ($null -eq $item -or $item -is [DBNull]) { continue }
        if (-not $ValueProperty -and ($item -is [string] -or $item -is [ValueType])) { & $check (& $plain $item); continue }
        $value = & $read $item ($ValueProperty ? $ValueProperty : 'Value')
        if ($null -eq $value -or $value -is [DBNull]) { continue }
        $label = if ($LabelProperty) { & $read $item $LabelProperty } elseif (-not $ValueProperty) { & $read $item 'Name' }
        [ordered]@{ value = & $check (& $plain $value); text = [string]($label ?? (& $plain $value)) }
    }
}
