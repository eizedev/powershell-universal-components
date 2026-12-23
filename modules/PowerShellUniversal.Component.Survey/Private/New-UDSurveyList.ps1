function New-UDSurveyList {
    <#
    .SYNOPSIS
        A list script with its settings, as New-UDSurveyField and New-UDSurvey -LoadOptions hand it on.
    .PARAMETER Field
        The field's name, for messages.
    .PARAMETER Value
        The script block, or a hashtable with Script, DependsOn, ValueProperty and LabelProperty.
    .EXAMPLE
        New-UDSurveyList -Field cluster -Value @{ Script = { Get-Cluster }; DependsOn = 'datacenter' }
    .OUTPUTS
        System.Management.Automation.PSCustomObject with Script, DependsOn, ValueProperty and LabelProperty.
    #>
    # returns an object; changes no state
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    [OutputType([pscustomobject])]
    param([Parameter(Mandatory)][string]$Field, [Parameter(Mandatory)][object]$Value)

    if ($Value -is [scriptblock]) { $Value = @{ Script = $Value } }
    if ($Value -isnot [System.Collections.IDictionary] -or $Value['Script'] -isnot [scriptblock]) { Stop-UDSurvey -Id 'LoadOptions' -Message ('-LoadOptions of {0} must be a script block or @{{ Script = {{ ... }}; DependsOn = ... }}.' -f $Field) }
    foreach ($key in $Value.Keys) { if ($key -notin 'Script', 'DependsOn', 'ValueProperty', 'LabelProperty') { Stop-UDSurvey -Id 'LoadOptions' -Message ('-LoadOptions of {0} has no setting {1}. It takes Script, DependsOn, ValueProperty and LabelProperty.' -f $Field, $key) } }
    if ($Value['LabelProperty'] -and -not $Value['ValueProperty']) { Stop-UDSurvey -Id 'LoadOptions' -Message ('{0}: -LabelProperty needs -ValueProperty.' -f $Field) }
    [pscustomobject]@{ Script = $Value['Script']; DependsOn = @($Value['DependsOn'] | Where-Object { $_ }); ValueProperty = [string]$Value['ValueProperty']; LabelProperty = [string]$Value['LabelProperty'] }
}
