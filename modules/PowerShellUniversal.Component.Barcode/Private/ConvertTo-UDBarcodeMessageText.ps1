function ConvertTo-UDBarcodeMessageText {
    <#
    .SYNOPSIS
        Prepares a text from outside for an error message.
    .DESCRIPTION
        Apps show the message to readers, some as HTML, and the text can come from another reader: it loses its
        angle brackets, and only the beginning of a long one is shown.
    .PARAMETER Text
        The text.
    .EXAMPLE
        ConvertTo-UDBarcodeMessageText '<b>INV-0042</b>'
    .OUTPUTS
        System.String.
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param([Parameter(Mandatory, Position = 0)][AllowEmptyString()][string]$Text)

    ($Text.Length -gt 40 ? $Text.Substring(0, 40) + '...' : $Text) -replace '[<>]'
}
