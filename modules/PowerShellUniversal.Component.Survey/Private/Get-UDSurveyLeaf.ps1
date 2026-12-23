function Get-UDSurveyLeaf {
    <#
    .SYNOPSIS
        The fields among some elements, also those inside groups without -Repeat.
    .PARAMETER Definition
        The elements' JSON dictionaries.
    .EXAMPLE
        Get-UDSurveyLeaf -Definition $children.Definition
    .OUTPUTS
        System.Collections.Specialized.OrderedDictionary, one by one.
    #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][object[]]$Definition)

    foreach ($element in $Definition) { if ($element.type -eq 'panel') { Get-UDSurveyLeaf -Definition $element.elements } else { $element } }
}
