function Get-UDMediaPart {
    <#
    .SYNOPSIS
        The slides or pictures given to a command, as an array, also of one or none.
    .PARAMETER InputObject
        What the app gave: the parts, or a script block that returns them.
    .PARAMETER Kind
        The part's mark: slide or galleryImage.
    .PARAMETER Hint
        The error for anything else.
    .EXAMPLE
        Get-UDMediaPart -InputObject $Slides -Kind slide -Hint 'New-UDCarousel: -Slides takes the slides of New-UDCarouselSlide.'
    .OUTPUTS
        System.Collections.Hashtable[]
    #>
    [CmdletBinding()]
    [OutputType([hashtable[]])]
    param([AllowNull()][object]$InputObject, [Parameter(Mandatory)][string]$Kind, [Parameter(Mandatory)][string]$Hint)
    if ($InputObject -is [scriptblock]) { $InputObject = & $InputObject }
    $parts = @($InputObject | Where-Object { $null -ne $_ })
    foreach ($part in $parts) {
        if ($part -isnot [System.Collections.IDictionary] -or $part['part'] -ne $Kind) { Stop-UDMedia -Id 'Parts' -Message $Hint }
    }
    , $parts
}
