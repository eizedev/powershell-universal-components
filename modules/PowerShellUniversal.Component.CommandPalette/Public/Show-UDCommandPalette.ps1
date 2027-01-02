function Show-UDCommandPalette {
    <#
    .SYNOPSIS
        Opens a command palette on the reader's page.
    .PARAMETER Id
        The palette's id.
    .PARAMETER Search
        A text that stands in the field, such as srv:web. It is searched as if the reader had typed it.
    .EXAMPLE
        New-UDButton -Text 'Commands' -OnClick { Show-UDCommandPalette -Id 'palette' }
    .EXAMPLE
        New-UDButton -Text 'Find a server' -OnClick { Show-UDCommandPalette -Id 'palette' -Search 'srv:' }
    .OUTPUTS
        None
    #>
    [CmdletBinding()]
    param([Parameter(Mandatory, Position = 0)][string]$Id, [string]$Search = '')
    # a new text each time lets the same call work twice
    Set-UDElement -Id $Id -Properties @{ command = 'show ' + [guid]::NewGuid(); search = $Search }
}
