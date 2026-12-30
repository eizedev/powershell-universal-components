function Assert-UDEChartTooltipMode {
    <#
    .SYNOPSIS
        Ends the calling command when -TooltipMode is no mode, with the error a failed parameter check gives.
    .DESCRIPTION
        The caller's script goes on, as after any wrong parameter value. A throw would end it.
    #>
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)][AllowNull()][object]$TooltipMode,
        [Parameter(Mandatory)][System.Management.Automation.PSCmdlet]$Cmdlet
    )

    try { $null = Test-UDEChartTooltipMode -TooltipMode $TooltipMode }
    catch {
        $Cmdlet.ThrowTerminatingError([System.Management.Automation.ErrorRecord]::new([System.ArgumentException]::new($_.Exception.Message), 'ParameterArgumentValidationError', 'InvalidData', $TooltipMode))
    }
}
