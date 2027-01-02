function ConvertTo-UDCommandLiteral {
    <#
    .SYNOPSIS
        A text as PowerShell code: in single quotes, with every quote in it doubled.
    .PARAMETER Text
        The text.
    .EXAMPLE
        ConvertTo-UDCommandLiteral "Anna's server"
    .OUTPUTS
        System.String
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param([Parameter(Position = 0)][AllowNull()][AllowEmptyString()][string]$Text)
    "'{0}'" -f [System.Management.Automation.Language.CodeGeneration]::EscapeSingleQuotedStringContent($Text)
}
