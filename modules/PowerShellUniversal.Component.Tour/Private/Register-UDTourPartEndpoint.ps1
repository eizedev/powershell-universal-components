function Register-UDTourPartEndpoint {
    <#
    .SYNOPSIS
        Registers the scripts of steps or items with PSU and returns the parts without them.
    .DESCRIPTION
        PSU turns only a component's own props into endpoints. So each script becomes a prop of the
        component, such as step0OnCheck, and the part keeps that prop's name.
    .PARAMETER Component
        The component that gets the props.
    .PARAMETER Part
        The steps or items. They stay as they are, so an app can use one twice.
    .PARAMETER Name
        The keys that hold an endpoint.
    .PARAMETER Prefix
        The start of the props' names.
    .PARAMETER Cmdlet
        The command's $PSCmdlet, which PSU's Endpoint.Register takes.
    .EXAMPLE
        Register-UDTourPartEndpoint -Component $component -Part $steps -Name onCheck -Prefix step -Cmdlet $PSCmdlet
    .OUTPUTS
        System.Collections.Hashtable[]
    #>
    [CmdletBinding()]
    [OutputType([hashtable[]])]
    param(
        [Parameter(Mandatory)][hashtable]$Component,
        [Parameter(Mandatory)][hashtable[]]$Part,
        [Parameter(Mandatory)][string[]]$Name,
        [Parameter(Mandatory)][string]$Prefix,
        [Parameter(Mandatory)][System.Management.Automation.PSCmdlet]$Cmdlet
    )
    $index = 0
    $registered = foreach ($original in $Part) {
        $copy = $original.Clone()
        foreach ($key in $Name) {
            if (-not $copy[$key]) { continue }
            $prop = '{0}{1}{2}' -f $Prefix, $index, ($key.Substring(0, 1).ToUpperInvariant() + $key.Substring(1))
            $null = $copy[$key].Register((Get-UDTourEndpointId -Id $Component.id -Prop $prop), $Cmdlet)
            $Component[$prop] = $copy[$key]
            $copy[$key] = $prop
        }
        $index++
        $copy
    }
    , @($registered)
}
