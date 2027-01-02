function Get-UDCommandItem {
    <#
    .SYNOPSIS
        The entries an app gave, as an array, also of one or none.
    .DESCRIPTION
        An entry comes from New-UDCommandItem, or is a hashtable with its parameters, such as from a .psd1 file. One that is
        wrong, for example with Rolle in place of Role, is left out as a whole and named in the log: shown without the part
        that is wrong, it could reach people it is not for.
    .PARAMETER InputObject
        Entries, or a script block that returns them.
    .PARAMETER Cmdlet
        The $PSCmdlet of the command the app called, which knows the app's variables. Without it a script in a
        hashtable gets none.
    .EXAMPLE
        Get-UDCommandItem -InputObject $Items -Cmdlet $PSCmdlet
    .OUTPUTS
        System.Collections.Hashtable[]
    #>
    [CmdletBinding()]
    [OutputType([hashtable[]])]
    param([AllowNull()][object]$InputObject, [System.Management.Automation.PSCmdlet]$Cmdlet)
    if ($InputObject -is [scriptblock]) { $InputObject = & (Get-UDCommandScript -Script $InputObject) }
    $found = foreach ($one in $InputObject) {
        if ($null -eq $one) { continue }
        if ($one -is [hashtable] -and $one['part'] -eq 'commandItem') { $one; continue }
        try {
            if ($one -isnot [System.Collections.IDictionary]) { throw ('it is a {0}, not an entry of New-UDCommandItem' -f $one.GetType().Name) }
            $parameters = @{}
            foreach ($key in $one.PSBase.Keys) { $parameters[[string]$key] = $one[$key] }
            foreach ($key in 'OnClick', 'Items') { if ($parameters[$key] -is [scriptblock]) { $parameters[$key] = Get-UDCommandScript -Script $parameters[$key] } }
            if ($null -ne $parameters['Items']) { $parameters.Items = Get-UDCommandItem -InputObject $parameters.Items -Cmdlet $Cmdlet }
            $item = New-UDCommandItem @parameters -ErrorAction Stop
            # the variables of the app's script, not of this one
            if ($item.onClick) { $item.variables = if ($Cmdlet) { Get-UDCommandVariable -Script ([string]$item.onClick.GetScriptBlock()) -Cmdlet $Cmdlet } else { @{} } }
            $item
        }
        catch { Write-Warning ('Command palette: the entry "{0}" is left out: {1}' -f $(if ($one -is [System.Collections.IDictionary]) { $one['Text'] }), $_.Exception.Message) }
    }
    , @($found)
}
