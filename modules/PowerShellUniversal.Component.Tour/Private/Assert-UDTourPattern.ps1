function Assert-UDTourPattern {
    <#
    .SYNOPSIS
        Stops on a regular expression the browser cannot read.
    .DESCRIPTION
        .NET's ECMAScript mode takes only what JavaScript has too.
    .PARAMETER Pattern
        The regular expression.
    .EXAMPLE
        Assert-UDTourPattern -Pattern '^SRV-\d+$'
    #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][string]$Pattern)
    try { $null = [regex]::new($Pattern, 'ECMAScript') }
    catch { Stop-UDTourCommand -Id 'Pattern' -Message "New-UDTourStep: the browser cannot read -ExpectedPattern '$Pattern'. $($_.Exception.InnerException.Message)" }
}
