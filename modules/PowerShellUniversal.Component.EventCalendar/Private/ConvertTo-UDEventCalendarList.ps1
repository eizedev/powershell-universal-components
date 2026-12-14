function ConvertTo-UDEventCalendarList {
    <#
    .SYNOPSIS
        Names with labels, from a dictionary or a list of names, as a list the browser keeps in order.
    .DESCRIPTION
        -Types and -Actions of New-UDEventCalendar take @{ name = 'label' } ([ordered] keeps the order)
        or plain names. A label can be a dictionary with the label under <LabelKey> and an icon name
        (@{ text = 'Open'; icon = 'open' }), which the browser draws when it knows the name. PSU would send an
        [ordered] dictionary as key/value pairs, so the result is a list of objects: { name, <LabelKey> } and icon when one is given.
    .PARAMETER InputObject
        The dictionary or the names.
    .PARAMETER LabelKey
        The property that holds the label: label for types, text for actions.
    .EXAMPLE
        ConvertTo-UDEventCalendarList -InputObject ([ordered]@{ patch = 'Patch window'; backup = 'Backup' }) -LabelKey label
    .OUTPUTS
        System.Management.Automation.PSCustomObject[]
    #>
    [CmdletBinding()]
    [OutputType([pscustomobject[]])]
    param([AllowNull()][object]$InputObject, [Parameter(Mandatory)][string]$LabelKey)
    if ($null -eq $InputObject) { return , @() }
    $names = if ($InputObject -is [System.Collections.IDictionary]) { @($InputObject.Keys) } else { @($InputObject) }
    $list = foreach ($name in $names) {
        if ($null -eq $name -or '' -eq $name) { continue }
        $label = if ($InputObject -is [System.Collections.IDictionary]) { $InputObject[$name] } else { $name }
        $icon = $null
        if ($label -is [System.Collections.IDictionary]) { $icon = $label['icon']; $label = $label[$LabelKey] }
        $item = [ordered]@{ name = [string]$name; $LabelKey = [string]$label }
        if ($icon) { $item.icon = [string]$icon }
        [pscustomobject]$item
    }
    , @($list)
}
