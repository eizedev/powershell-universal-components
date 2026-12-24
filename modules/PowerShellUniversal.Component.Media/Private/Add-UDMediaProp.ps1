function Add-UDMediaProp {
    <#
    .SYNOPSIS
        Adds the optional parameters a New-UD* command got to the component it returns.
    .DESCRIPTION
        A parameter nobody set stays out, so the component keeps its own default. An endpoint is registered
        with PSU under the id <component id>-<prop>: endpoints with one id replace each other, and the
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
        Add-UDMediaProp -Component $component -Bound $PSBoundParameters -Name Height, Style -Endpoint OnClick -Cmdlet $PSCmdlet
    #>
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)][hashtable]$Component,
        [Parameter(Mandatory)][System.Collections.IDictionary]$Bound,
        [Parameter(Mandatory)][string[]]$Name,
        [string[]]$Endpoint = @(),
        [System.Management.Automation.PSCmdlet]$Cmdlet
    )
    foreach ($parameter in $Name + $Endpoint) {
        if (-not $Bound.ContainsKey($parameter)) { continue }
        # also an empty list is a limit: only the app's own server
        if ($parameter -eq 'AllowedUrl') { $Component.allowedUrl = @($Bound.AllowedUrl | Where-Object { $_ }); continue }
        if ($null -eq $Bound[$parameter]) { continue }
        $value = $Bound[$parameter]
        $prop = $parameter.Substring(0, 1).ToLowerInvariant() + $parameter.Substring(1)
        if ($parameter -in $Endpoint) { $null = $value.Register(('{0}-{1}' -f $Component.id, $prop), $Cmdlet) }
        # DBNull and dates of a data row
        if ($parameter -eq 'Value') { $value = ConvertTo-PSUComponentValue $value }
        # a bare number in a CSS size is pixels, as in New-UDPivotReport; a picture's -Height is a number
        if ($parameter -in 'Height', 'MinimumWidth' -and $value -is [string] -and $value -match '^\d+(\.\d+)?$') { $value += 'px' }
        $Component[$prop] = $value -is [switch] ? $value.IsPresent : $value
    }
}
