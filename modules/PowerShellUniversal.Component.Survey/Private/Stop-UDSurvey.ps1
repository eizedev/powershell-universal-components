function Stop-UDSurvey {
    <#
    .SYNOPSIS
        Throws an error of this module with an id of its own.
    .DESCRIPTION
        An error text holds plain text only: single angle quotes stand in place of < and >.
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

    # U+2039 and U+203A: the text keeps its meaning ("<= 10")
    $plain = $Message.Replace('<', [string][char]0x2039).Replace('>', [string][char]0x203A)
    throw [System.Management.Automation.ErrorRecord]::new([System.ArgumentException]::new($plain), "UDSurvey.$Id", 'InvalidArgument', $null)
}
