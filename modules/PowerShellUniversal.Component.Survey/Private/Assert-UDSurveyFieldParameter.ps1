function Assert-UDSurveyFieldParameter {
    <#
    .SYNOPSIS
        Stops on a parameter of New-UDSurveyField that its -Type cannot use, instead of dropping it silently.
    .PARAMETER Bound
        New-UDSurveyField's bound parameters with the values of the current pipeline row.
    .PARAMETER Type
        The field's type.
    .EXAMPLE
        Assert-UDSurveyFieldParameter -Bound @{ Name = 'host'; Pattern = '^a' } -Type Text
    .OUTPUTS
        None.
    #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][System.Collections.IDictionary]$Bound, [Parameter(Mandatory)][string]$Type)

    $choice = 'Select', 'MultiSelect', 'Radio', 'Checkbox', 'ButtonGroup'
    $allowed = @{
        Options = $choice; LoadOptions = $choice; ValueProperty = $choice; LabelProperty = $choice; DependsOn = $choice; HideWhenEmpty = $choice
        Placeholder = 'Text', 'Multiline', 'Number', 'Email', 'Select', 'MultiSelect'
        Pattern = 'Text', 'Multiline', 'Email'; PatternMessage = 'Text', 'Multiline', 'Email'
        Minimum = 'Number', 'Slider', 'Date', 'DateTime'; Maximum = 'Number', 'Slider', 'Date', 'DateTime'
    }
    # an empty cell of a table counts as not given
    $given = @($Bound.Keys | Where-Object { $value = $Bound[$_]; $null -ne $value -and -not ($value -is [string] -and $value -eq '') -and -not ($value -is [switch] -and -not $value) -and -not ($value -is [array] -and -not @($value | Where-Object { "$_" }).Count) })
    foreach ($name in $given) {
        if ($allowed.ContainsKey($name) -and $Type -notin $allowed[$name]) { Stop-UDSurvey -Id 'FieldParameter' -Message ('{0}: -{1} does not apply to -Type {2}. It works with {3}.' -f $Bound['Name'], $name, $Type, ($allowed[$name] -join ', ')) }
    }
    if ('PatternMessage' -in $given -and 'Pattern' -notin $given) { Stop-UDSurvey -Id 'FieldParameter' -Message ('{0}: -PatternMessage belongs to -Pattern.' -f $Bound['Name']) }
    if ('RequiredIf' -in $given -and $Type -eq 'Switch') { Stop-UDSurvey -Id 'FieldParameter' -Message ('{0}: a switch always has an answer, so -RequiredIf does not apply. -Required asks for it to be on.' -f $Bound['Name']) }
    if ($Type -in $choice) {
        if ('Options' -in $given -and 'LoadOptions' -in $given) { Stop-UDSurvey -Id 'FieldParameter' -Message ('{0}: give -Options or -LoadOptions, not both.' -f $Bound['Name']) }
        if (-not ('Options' -in $given -or 'LoadOptions' -in $given)) { Stop-UDSurvey -Id 'FieldParameter' -Message ('{0}: -Type {1} needs -Options or -LoadOptions.' -f $Bound['Name'], $Type) }
        if ('LoadOptions' -notin $given -and 'DependsOn' -in $given) { Stop-UDSurvey -Id 'FieldParameter' -Message ('{0}: -DependsOn belongs to -LoadOptions.' -f $Bound['Name']) }
    }
}
