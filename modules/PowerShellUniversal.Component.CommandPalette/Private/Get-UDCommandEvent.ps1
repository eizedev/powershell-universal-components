function Get-UDCommandEvent {
    <#
    .SYNOPSIS
        What a script gets as $EventData: the chosen entry and the one it belongs to.
    .PARAMETER Item
        The entry.
    .PARAMETER Parent
        The entry it belongs to.
    .EXAMPLE
        Get-UDCommandEvent -Item $item -Parent $parent
    .OUTPUTS
        PSCustomObject with Name, Text and Parent.
    #>
    [CmdletBinding()]
    [OutputType([pscustomobject])]
    param([Parameter(Mandatory)][hashtable]$Item, [AllowNull()][hashtable]$Parent)
    $name = if ($Item.name) { $Item.name } else { $Item.text }
    [pscustomobject]@{ Name = $name; Text = $Item.text; Parent = if ($Parent) { Get-UDCommandEvent -Item $Parent } }
}
