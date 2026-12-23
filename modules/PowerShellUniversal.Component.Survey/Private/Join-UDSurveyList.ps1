function Join-UDSurveyList {
    <#
    .SYNOPSIS
        The list scripts of several elements in one hashtable.
    .PARAMETER Element
        The elements.
    .PARAMETER Prefix
        The repeating group around them: its fields are named group.field.
    .EXAMPLE
        Join-UDSurveyList -Element $children -Prefix 'disks.'
    .OUTPUTS
        System.Collections.Hashtable: field name to list script.
    #>
    [CmdletBinding()]
    [OutputType([hashtable])]
    param([object[]]$Element, [string]$Prefix)

    $all = @{}
    foreach ($item in $Element) { foreach ($name in $item.Lists.Keys) { $all["$Prefix$name"] = $item.Lists[$name] } }
    $all
}
