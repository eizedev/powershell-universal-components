function Hide-UDCommandPalette {
    <#
    .SYNOPSIS
        Closes a command palette on the reader's page.
    .PARAMETER Id
        The palette's id.
    .EXAMPLE
        New-UDButton -Text 'Commands' -OnClick { Hide-UDCommandPalette -Id 'palette' }
    .OUTPUTS
        None
    #>
    [CmdletBinding()]
    param([Parameter(Mandatory, Position = 0)][string]$Id)
    # a new text each time lets the same call work twice
    Set-UDElement -Id $Id -Properties @{ command = 'hide ' + [guid]::NewGuid() }
}
