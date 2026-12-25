function Stop-UDMedia {
    <#
    .SYNOPSIS
        Throws an error of this module with an id of its own.
    .PARAMETER Id
        The error id: UDMedia.<Id> in FullyQualifiedErrorId.
    .PARAMETER Message
        Which command, what is wrong, and what to do.
    .EXAMPLE
        Stop-UDMedia -Id 'Captions' -Message 'New-UDVideo: each entry of -Captions needs a source.'
    .OUTPUTS
        None. Always throws.
    #>
    # throws only; changes no state
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    param([Parameter(Mandatory)][string]$Id, [Parameter(Mandatory)][string]$Message)

    throw [System.Management.Automation.ErrorRecord]::new([System.ArgumentException]::new($Message), "UDMedia.$Id", 'InvalidArgument', $null)
}
