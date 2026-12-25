function New-UDHighlight {
    <#
    .SYNOPSIS
        Lights up one component of the page when a script asks for it.
    .DESCRIPTION
        The rest of the page is dimmed, and a window beside the component says why. It shows nothing until
        Show-UDHighlight. Get-UDElement returns id, active (also
        while it waits for its element) and element.
    .PARAMETER Id
        The name for Show-UDHighlight and Hide-UDHighlight.
    .PARAMETER Element
        What to light up: the -Id of a PSU component, or a CSS selector. Show-UDHighlight can name another.
    .PARAMETER Title
        The heading of the window.
    .PARAMETER Text
        What the window says. Without -Title, -Text and -Content, only the element is lit, and nothing shows when
        it is not on the page.
    .PARAMETER Content
        PSU components below the text.
    .PARAMETER Side
        Where the window stands beside the element: Top, Right, Bottom (without it), Left, or Over it.
    .PARAMETER Align
        Which edge of the element it lines up with: Start (without it), Center or End.
    .PARAMETER HideAfter
        Ends by itself this long after it showed, in milliseconds.
    .PARAMETER NoClose
        The reader cannot end it; -HideAfter or Hide-UDHighlight does.
    .PARAMETER OverlayClick
        What a click on the dimmed page does: Close (without it) or None. Without a window, it always closes.
        Not used with -Interaction Page, where clicks go to the page: without a window, give -HideAfter too.
    .PARAMETER Interaction
        What the reader can use meanwhile: Element (the element itself, without it), Hover (the element
        shows its tooltip but takes no click), None, or Page (everything).
    .PARAMETER ScrollTo
        Where the element comes to rest when the page scrolls to it: Center, Start, End or Nearest. None does not
        scroll.
    .PARAMETER Focus
        What gets the keyboard focus: Popover (the window, without it), Element, or None.
    .PARAMETER WaitForElement
        How long to wait for an element that is not on the page yet, in milliseconds: 10000 without it.
        The page stays usable meanwhile. After it, the window shows in the middle of the page.
        0 does not wait.
    .PARAMETER SmoothScroll
        The page glides to the element instead of jumping.
    .PARAMETER NoAnimation
        The light and the window change without motion.
    .PARAMETER Duration
        How long the light takes to come, in milliseconds.
    .PARAMETER OverlayColor
        The colour over the rest of the page. Without it, the app's --psu-tour-overlay.
    .PARAMETER OverlayOpacity
        How strongly it covers the page, from 0 to 1.
    .PARAMETER StagePadding
        The space around the element, in pixels.
    .PARAMETER StageRadius
        The radius of its corners, in pixels.
    .PARAMETER PopoverOffset
        The space between the element and the window, in pixels.
    .PARAMETER OnShow
        Runs when it shows. $EventData has id and element.
    .PARAMETER OnHide
        Runs when it ended. $EventData also has reason: close, escape, overlay, or stopped (a script,
        -HideAfter, another highlight or tour that began, or a page change that takes the highlight away).
    .PARAMETER Locale
        The language of the module's own texts, such as de-DE. Without it, the browser's. English and German are built in.
    .PARAMETER Labels
        Texts to replace: close.
    .PARAMETER ClassName
        A CSS class for the window.
    .PARAMETER Style
        CSS for the window, such as @{ maxWidth = '480px' }.
    .EXAMPLE
        New-UDHighlight -Id 'look' -Title 'Here' -Text 'This machine needs a restart.' -HideAfter 5000
        New-UDButton -Text 'Where?' -OnClick { Show-UDHighlight -Id 'look' -Element 'srv-01' }
    .OUTPUTS
        System.Collections.Hashtable
    #>
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    [OutputType([hashtable])]
    param(
        [Parameter(Mandatory, Position = 0)][string]$Id,
        [string]$Element,
        [string]$Title,
        [string]$Text,
        [scriptblock]$Content,
        [ValidateSet('Top', 'Right', 'Bottom', 'Left', 'Over')][string]$Side,
        [ValidateSet('Start', 'Center', 'End')][string]$Align,
        [ValidateRange(0, [int]::MaxValue)][int]$HideAfter,
        [switch]$NoClose,
        [ValidateSet('Close', 'None')][string]$OverlayClick,
        [ValidateSet('Element', 'Hover', 'None', 'Page')][string]$Interaction,
        [ValidateSet('Center', 'Start', 'End', 'Nearest', 'None')][string]$ScrollTo,
        [ValidateSet('Popover', 'Element', 'None')][string]$Focus,
        [ValidateRange(0, [int]::MaxValue)][int]$WaitForElement,
        [switch]$SmoothScroll,
        [switch]$NoAnimation,
        [ValidateRange(0, [int]::MaxValue)][int]$Duration,
        [string]$OverlayColor,
        [ValidateRange(0.0, 1.0)][double]$OverlayOpacity,
        [ValidateRange(0, [int]::MaxValue)][int]$StagePadding,
        [ValidateRange(0, [int]::MaxValue)][int]$StageRadius,
        [ValidateRange(0, [int]::MaxValue)][int]$PopoverOffset,
        [Endpoint]$OnShow,
        [Endpoint]$OnHide,
        [ValidatePattern('^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$')][string]$Locale,
        [hashtable]$Labels,
        [string]$ClassName,
        [hashtable]$Style
    )
    Assert-UDTourLabel -Command 'New-UDHighlight' -Labels $Labels -Known 'close'
    if ($NoClose -and $OverlayClick -eq 'Close') { Stop-UDTourCommand -Id 'NoClose' -Message 'New-UDHighlight: -NoClose and -OverlayClick Close exclude each other.' }
    $component = New-UDTourComponent -Type 'ud-highlight' -Id $Id
    Add-UDTourProp -Component $component -Bound $PSBoundParameters -Name Element, Title, Text, Side, Align, HideAfter, NoClose, OverlayClick, Interaction, ScrollTo, Focus, WaitForElement, SmoothScroll, NoAnimation, Duration, OverlayColor, OverlayOpacity, StagePadding, StageRadius, PopoverOffset, Locale, Labels, ClassName, Style -Endpoint OnShow, OnHide -Cmdlet $PSCmdlet
    if ($Content) { $component.content = @(& $Content) }
    $component
}
