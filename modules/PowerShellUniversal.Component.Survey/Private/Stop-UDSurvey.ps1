function Stop-UDSurvey {
    <#
    .SYNOPSIS
        Throws an error of this module with an id of its own.
    .PARAMETER Id
        The error id: UDSurvey.<Id> in FullyQualifiedErrorId.
    .PARAMETER Message
        What is wrong, where, and what to do.
    .EXAMPLE
        Stop-UDSurvey -Id 'DefinitionKey' -Message 'pages[0].titel: unknown key.'
    .OUTPUTS
        None. Always throws.
    #>
    # throws only; changes no state
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    param([Parameter(Mandatory)][string]$Id, [Parameter(Mandatory)][string]$Message)

    throw [System.Management.Automation.ErrorRecord]::new([System.ArgumentException]::new($Message), "UDSurvey.$Id", 'InvalidArgument', $null)
}
