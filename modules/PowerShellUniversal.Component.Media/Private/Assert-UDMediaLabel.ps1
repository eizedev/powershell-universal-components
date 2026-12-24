function Assert-UDMediaLabel {
    <#
    .SYNOPSIS
        Stops on a key of -Labels the command does not have, such as a misspelled one.
    .PARAMETER Labels
        The command's -Labels.
    .PARAMETER Known
        The keys it has, as in Components/labels.js.
    .EXAMPLE
        Assert-UDMediaLabel -Labels @{ close = 'Back' } -Known 'close', 'open'
    #>
    [CmdletBinding()]
    param([AllowNull()][hashtable]$Labels, [Parameter(Mandatory)][string[]]$Known)
    foreach ($key in $Labels.Keys) {
        if ($key -notin $Known) { throw "-Labels has no text '$key'. It takes: $($Known -join ', ')." }
    }
}
