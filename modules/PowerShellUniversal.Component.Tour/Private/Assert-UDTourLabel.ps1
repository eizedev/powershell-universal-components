function Assert-UDTourLabel {
    <#
    .SYNOPSIS
        Stops on a key of -Labels the command does not have, such as a misspelled one.
    .PARAMETER Command
        The command, for the message.
    .PARAMETER Labels
        The command's -Labels.
    .PARAMETER Known
        The keys it has, as in Components/labels.js.
    .EXAMPLE
        Assert-UDTourLabel -Command New-UDTour -Labels @{ next = 'Go on' } -Known 'next', 'done'
    #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][string]$Command, [AllowNull()][hashtable]$Labels, [Parameter(Mandatory)][string[]]$Known)
    foreach ($key in $Labels.Keys) {
        if ($key -notin $Known) { Stop-UDTourCommand -Id 'Labels' -Message "${Command}: -Labels has no text '$key'. It takes: $($Known -join ', ')." }
    }
}
