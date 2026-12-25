function Add-UDTourProp {
    <#
    .SYNOPSIS
        Adds the optional parameters a command got to the component or part it returns.
    .DESCRIPTION
        A parameter nobody set stays out, so the component keeps its own default. An endpoint is registered
        with PSU under an id of its own (Get-UDTourEndpointId): endpoints with one id replace each other, and the
        component's own id is taken.
    .PARAMETER Component
        The hashtable to complete.
    .PARAMETER Bound
        The command's $PSBoundParameters.
    .PARAMETER Name
        The parameters to add. Each becomes the prop of the same name with its first letter in lower case.
    .PARAMETER Endpoint
        The endpoint parameters to register and add.
    .PARAMETER Cmdlet
        The command's $PSCmdlet, which PSU's Endpoint.Register takes.
    .EXAMPLE
        Add-UDTourProp -Component $component -Bound $PSBoundParameters -Name Version, Style -Endpoint OnStart -Cmdlet $PSCmdlet
    #>
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)][AllowEmptyCollection()][hashtable]$Component,
        [Parameter(Mandatory)][System.Collections.IDictionary]$Bound,
        [Parameter(Mandatory)][string[]]$Name,
        [string[]]$Endpoint = @(),
        [System.Management.Automation.PSCmdlet]$Cmdlet
    )
    # an empty key is no mistake of the app's author: $User is empty where nobody signs in
    if ($Bound.ContainsKey('StorageKey') -and -not $Bound['StorageKey']) {
        Write-Warning "$($Component.type) '$($Component.id)': -StorageKey is empty, so everyone who uses this browser shares what it remembers."
    }
    foreach ($parameter in $Name + $Endpoint) {
        if (-not $Bound.ContainsKey($parameter) -or $null -eq $Bound[$parameter]) { continue }
        $value = $Bound[$parameter]
        $prop = $parameter.Substring(0, 1).ToLowerInvariant() + $parameter.Substring(1)
        if ($parameter -in $Endpoint) { $null = $value.Register((Get-UDTourEndpointId -Id $Component.id -Prop $prop), $Cmdlet) }
        $Component[$prop] = $value -is [switch] ? $value.IsPresent : $value
    }
}
