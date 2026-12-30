function New-UDHintGroup {
    <#
    .SYNOPSIS
        Hints on a page: points that say what is new or easy to miss.
    .DESCRIPTION
        Put it anywhere on the page. A hint shows once its component is there, also when it loads later.
        Get-UDElement returns id, visible, open (the open hint) and dismissed (the names).
    .PARAMETER Id
        The group's name: for Set-UDHintGroup, and what the browser remembers it by.
    .PARAMETER Hints
        The hints from New-UDHint, or a script block that returns them. There may be none, such as when nothing is new.
    .PARAMETER Hidden
        Shows them only after Set-UDHintGroup -Show.
    .PARAMETER Overlay
        Dims the page while a hint is open.
    .PARAMETER OverlayColor
        The colour over the rest of the page. Without it, the app's --psu-tour-overlay.
    .PARAMETER OverlayOpacity
        How strongly it covers the page, from 0 to 1.
    .PARAMETER ButtonText
        The button's text for all hints without their own.
    .PARAMETER NoAnimation
        No point pulses. A reader who asked the system for less motion never sees it.
    .PARAMETER PopoverOffset
        The space between the element and the window, in pixels.
    .PARAMETER Version
        A new value shows it again to everyone, such as after a change: '2' or '2027-01'.
    .PARAMETER Storage
        Where it is remembered: LocalStorage (without it), the reader's browser on this device, or None.
    .PARAMETER StorageKey
        Keeps people apart who share one browser, such as $User. It is part of the name in the browser's storage.
        An empty one, such as $User without a sign-in, warns and keeps nobody apart.
    .PARAMETER OnOpen
        Runs when a hint opens. $EventData has id and hint (its -Name).
    .PARAMETER OnDismiss
        Runs when its button was clicked, with the same $EventData.
    .PARAMETER Locale
        The language of the module's own texts, such as de-DE. Without it, the browser's. English and German are built in.
    .PARAMETER Labels
        Texts to replace: gotIt, close, openHint ('Show the hint: {title}', for screen readers).
    .PARAMETER ClassName
        A CSS class for every window of the group.
    .PARAMETER Style
        CSS for every window of the group.
    .EXAMPLE
        New-UDHintGroup -Id 'news' -Hints {
            New-UDHint -Element 'export' -Title 'New: export to Excel' -Text 'Keeps the filters you have set.'
            New-UDHint -Element 'newOrder' -Title 'First order?' -Text 'The tour shows how.' -Tour 'order' -ButtonText 'Show me'
        }
    .OUTPUTS
        System.Collections.Hashtable
    #>
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    [OutputType([hashtable])]
    param(
        [Parameter(Mandatory, Position = 0)][string]$Id,
        [Parameter(Mandatory, Position = 1)][AllowNull()][object]$Hints,
        [switch]$Hidden,
        [switch]$Overlay,
        [string]$OverlayColor,
        [ValidateRange(0.0, 1.0)][double]$OverlayOpacity,
        [string]$ButtonText,
        [switch]$NoAnimation,
        [ValidateRange(0, [int]::MaxValue)][int]$PopoverOffset,
        [string]$Version,
        [ValidateSet('LocalStorage', 'None')][string]$Storage,
        [string]$StorageKey,
        [Endpoint]$OnOpen,
        [Endpoint]$OnDismiss,
        [ValidatePattern('^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$')][string]$Locale,
        [hashtable]$Labels,
        [string]$ClassName,
        [hashtable]$Style
    )
    Assert-UDTourLabel -Command 'New-UDHintGroup' -Labels $Labels -Known 'gotIt', 'close', 'openHint'
    $parts = Get-UDTourPart -InputObject $Hints -Kind hint -Hint 'New-UDHintGroup: -Hints takes the hints of New-UDHint.'
    Assert-UDTourName -Command 'New-UDHintGroup' -Name $parts.name
    $component = New-UDTourComponent -Type 'ud-hint-group' -Id $Id
    Add-UDTourProp -Component $component -Bound $PSBoundParameters -Name Overlay, OverlayColor, OverlayOpacity, ButtonText, NoAnimation, PopoverOffset, Version, Storage, StorageKey, Locale, Labels, ClassName, Style -Endpoint OnOpen, OnDismiss -Cmdlet $PSCmdlet
    # PSU itself leaves out a component with the prop hidden
    if ($PSBoundParameters.ContainsKey('Hidden')) { $component.startHidden = $Hidden.IsPresent }
    $component.hints = $parts
    $component
}
