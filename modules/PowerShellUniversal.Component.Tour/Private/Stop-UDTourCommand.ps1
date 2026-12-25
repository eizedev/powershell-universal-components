function Stop-UDTourCommand {
    <#
    .SYNOPSIS
        Throws an error of this module with an id of its own.
    .PARAMETER Id
        The error id: UDTour.<Id> in FullyQualifiedErrorId.
    .PARAMETER Message
        Which command, what is wrong, and what to do.
    .EXAMPLE
        Stop-UDTourCommand -Id 'Parts' -Message 'New-UDTour: -Steps has no step.'
    .OUTPUTS
        None. Always throws.
    #>
    # throws only; changes no state
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    param([Parameter(Mandatory)][string]$Id, [Parameter(Mandatory)][string]$Message)

    throw [System.Management.Automation.ErrorRecord]::new([System.ArgumentException]::new($Message), "UDTour.$Id", 'InvalidArgument', $null)
}
