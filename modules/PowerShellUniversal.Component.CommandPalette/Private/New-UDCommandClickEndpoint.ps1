function New-UDCommandClickEndpoint {
    <#
    .SYNOPSIS
        The script of one of the app's own entries, as PSU runs it on a click.
    .DESCRIPTION
        $EventData is written into the script, so the browser cannot change it. So are the roles of the groups around the
        entry: PSU checks one list of roles, and the reader needs one of each.
    .PARAMETER Item
        The entry, with its -OnClick.
    .PARAMETER Parent
        The entry it belongs to.
    .EXAMPLE
        New-UDCommandClickEndpoint -Item $item -Parent $parent
    .OUTPUTS
        Endpoint
    #>
    # describes a script for PSU to register; changes no state, so no ShouldProcess
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    param([Parameter(Mandatory)][hashtable]$Item, [hashtable]$Parent)
    $code = [System.Text.StringBuilder]::new((Get-UDCommandReader))
    foreach ($roles in @($Item.within)) {
        if (-not $roles) { continue }
        $list = ($roles | ForEach-Object { ConvertTo-UDCommandLiteral $_ }) -join ', '
        $null = $code.AppendLine("if (-not @(`$udCommandRoles | Where-Object { `$_ -in $list }).Count) { return }")
    }
    $chosen = Get-UDCommandEvent -Item $Item -Parent $Parent
    $belongs = if ($chosen.Parent) { '[pscustomobject]@{{ Name = {0}; Text = {1}; Parent = $null }}' -f (ConvertTo-UDCommandLiteral $chosen.Parent.Name), (ConvertTo-UDCommandLiteral $chosen.Parent.Text) } else { '$null' }
    $null = $code.AppendLine(('$EventData = [pscustomobject]@{{ Name = {0}; Text = {1}; Parent = {2} }}' -f (ConvertTo-UDCommandLiteral $chosen.Name), (ConvertTo-UDCommandLiteral $chosen.Text), $belongs))
    $null = $code.Append([string]$Item.onClick.GetScriptBlock())
    [Endpoint][scriptblock]::Create($code.ToString())
}
