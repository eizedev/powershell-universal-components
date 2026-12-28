function Set-UDSampleData {
    <#
    .SYNOPSIS
        Sends new entries to a component on the page.
    .PARAMETER Id
        The component's -Id.
    .PARAMETER Data
        The new entries, as New-UDSample takes them. They replace the old ones.
    .EXAMPLE
        Set-UDSampleData -Id 'list' -Data (Get-Process | Select-Object -First 5 Name, CPU)
    .OUTPUTS
        None.
    #>
    [CmdletBinding(SupportsShouldProcess)]
    [OutputType([void])]
    param(
        [Parameter(Mandatory)][string]$Id,
        [Parameter(Mandatory)][AllowNull()][AllowEmptyCollection()][object]$Data
    )
    if ($PSCmdlet.ShouldProcess($Id, 'Set data')) {
        Set-UDElement -Id $Id -Properties @{ data = ConvertTo-PSUComponentData -InputObject $Data }
    }
}
