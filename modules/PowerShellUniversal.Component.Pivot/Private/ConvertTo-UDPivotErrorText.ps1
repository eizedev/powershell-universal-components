function ConvertTo-UDPivotErrorText {
    <#
    .SYNOPSIS
        A value for an error text, with single angle quotes in place of < and >.
    .DESCRIPTION
        For what the app's author did not write: a view's name, a column's name, an answer of
        pivotkit-server, a parser's message. An error text holds plain text only.
    .PARAMETER Text
        The value.
    .EXAMPLE
        throw ('-Templates, "{0}": no view.' -f (ConvertTo-UDPivotErrorText -Text $name))
    .OUTPUTS
        System.String
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param([AllowNull()][AllowEmptyString()][string]$Text)
    # U+2039 and U+203A: the text keeps its meaning ("<= 10")
    $Text.Replace('<', [string][char]0x2039).Replace('>', [string][char]0x203A)
}
