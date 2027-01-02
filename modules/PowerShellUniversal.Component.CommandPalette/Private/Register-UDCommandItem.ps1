function Register-UDCommandItem {
    <#
    .SYNOPSIS
        Registers the scripts of the app's own entries and returns the entries without them.
    .DESCRIPTION
        PSU turns only a component's own props into endpoints. So each script becomes a prop of the palette, such as
        item0x2OnClick, and the entry keeps that prop's name.
    .PARAMETER Component
        The palette that gets the props.
    .PARAMETER Item
        The entries of Select-UDCommandItem.
    .PARAMETER Prefix
        The start of the props' names.
    .PARAMETER Parent
        The entry they belong to.
    .EXAMPLE
        Register-UDCommandItem -Component $component -Item $items
    .OUTPUTS
        None. It changes the entries.
    #>
    [CmdletBinding()]
    [OutputType([void])]
    param(
        [Parameter(Mandatory)][hashtable]$Component,
        [Parameter(Mandatory)][AllowEmptyCollection()][hashtable[]]$Item,
        [string]$Prefix = 'item',
        [hashtable]$Parent
    )
    $index = 0
    foreach ($one in $Item) {
        $name = "$Prefix$index"
        $index++
        if ($one.onClick) {
            $prop = "${name}OnClick"
            $script = New-UDCommandClickEndpoint -Item $one -Parent $Parent
            # PSU takes one list of roles, and one of them is enough. Those of the groups around are checked in the script
            Register-UDCommandEndpoint -UdCommandScript $script -UdCommandId "$($Component.id)-$prop" -UdCommandVariables $one.variables -UdCommandRole @($one.within | Select-Object -Last 1 | ForEach-Object { $_ })
            $Component[$prop] = $script
            $one.onClick = $prop
        }
        if ($one.items) { Register-UDCommandItem -Component $Component -Item $one.items -Prefix "${name}x" -Parent $one }
        foreach ($key in 'variables', 'within', 'part') { $one.Remove($key) }
    }
}
