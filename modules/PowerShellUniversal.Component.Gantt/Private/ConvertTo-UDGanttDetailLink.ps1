function ConvertTo-UDGanttDetailLink {
    <#
    .SYNOPSIS
        One link of the detail panel: @{ text; url } or @{ text; action }, or a text between links.
    .DESCRIPTION
        The browser opens an app path (/...), http, https and mailto. A link with any other address keeps
        its text only and is marked with refused, for the warning.
    .PARAMETER Value
        The dictionary or the text.
    .EXAMPLE
        ConvertTo-UDGanttDetailLink -Value @{ text = 'CHG41'; url = '/changes/41' }
    .OUTPUTS
        System.Management.Automation.PSCustomObject
    #>
    [CmdletBinding()]
    [OutputType([pscustomobject])]
    param([Parameter(Mandatory)][object]$Value)
    if ($Value -isnot [System.Collections.IDictionary]) { return [pscustomobject]@{ text = ConvertTo-UDGanttText $Value } }
    $target = [string]($Value['action'] ? $Value['action'] : $Value['url'])
    $text = $Value['text'] ? (ConvertTo-UDGanttText $Value['text']) : $target
    if ($Value['action']) { return [pscustomobject]@{ text = $text; action = $target } }
    # the same addresses as safeUrl in shared/js/address.js
    if ($target -match '^(?![^\x00-\x1f\x7f]*[\x00-\x1f\x7f])(/(?![/\\])|https?://|mailto:)') { return [pscustomobject]@{ text = $text; url = $target } }
    [pscustomobject]@{ text = $text; refused = $true }
}
