function New-UDHint {
    <#
    .SYNOPSIS
        One hint: a point at a component that opens a small window.
    .DESCRIPTION
        The page stays usable. A hint waits for the reader's click and stays away once the button was clicked.
    .PARAMETER Element
        Where the point sits: the -Id of a PSU component, or a CSS selector.
    .PARAMETER Title
        The heading of its window.
    .PARAMETER Text
        What the window says.
    .PARAMETER Name
        The hint's name: for Set-UDHintGroup, and what the browser remembers it by. Without it, -Element.
    .PARAMETER Content
        PSU components below the text.
    .PARAMETER Tour
        The -Id of a New-UDTour the window's button starts.
    .PARAMETER ButtonText
        The text of the button. Without it, "Got it" in the reader's language.
    .PARAMETER NoButton
        No button. The hint then stays until Set-UDHintGroup -Dismiss.
    .PARAMETER BeaconSide
        The edge of the element the point sits on: Top (without it), Right, Bottom or Left.
    .PARAMETER BeaconAlign
        Where on this edge: Start, Center or End (without it).
    .PARAMETER OffsetX
        Moves the point to the right, in pixels; a negative number to the left.
    .PARAMETER OffsetY
        Moves the point down, in pixels; a negative number up.
    .PARAMETER NoAnimation
        The point does not pulse.
    .PARAMETER Side
        Where the window stands beside the point: Top, Right, Bottom (without it), Left, or Over it. It moves when
        there is no room.
    .PARAMETER Align
        Which edge of the point it lines up with: Start (without it), Center or End.
    .PARAMETER Version
        A new value shows this hint again to readers who dismissed it.
    .PARAMETER ClassName
        A CSS class for the point and its window.
    .PARAMETER Style
        CSS for the window, such as @{ maxWidth = '480px' }.
    .EXAMPLE
        New-UDHint -Element 'export' -Title 'New: export to Excel' -Text 'Keeps the filters you have set.'
    .OUTPUTS
        System.Collections.Hashtable
    #>
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    [OutputType([hashtable])]
    param(
        [Parameter(Mandatory, Position = 0)][string]$Element,
        [Parameter(Position = 1)][string]$Title,
        [Parameter(Position = 2)][string]$Text,
        [ValidateNotNullOrEmpty()][string]$Name,
        [scriptblock]$Content,
        [ValidateNotNullOrEmpty()][string]$Tour,
        [string]$ButtonText,
        [switch]$NoButton,
        [ValidateSet('Top', 'Right', 'Bottom', 'Left')][string]$BeaconSide,
        [ValidateSet('Start', 'Center', 'End')][string]$BeaconAlign,
        [int]$OffsetX,
        [int]$OffsetY,
        [switch]$NoAnimation,
        [ValidateSet('Top', 'Right', 'Bottom', 'Left', 'Over')][string]$Side,
        [ValidateSet('Start', 'Center', 'End')][string]$Align,
        [string]$Version,
        [string]$ClassName,
        [hashtable]$Style
    )
    if (-not ($Title -or $Text -or $Content)) { Stop-UDTourCommand -Id 'Hint' -Message 'New-UDHint: a hint needs -Title, -Text or -Content.' }
    if ($NoButton -and ($Tour -or $ButtonText)) { Stop-UDTourCommand -Id 'Hint' -Message 'New-UDHint: -NoButton leaves out the button that -Tour and -ButtonText need.' }
    $hint = @{ part = 'hint'; name = $Name ? $Name : $Element }
    Add-UDTourProp -Component $hint -Bound $PSBoundParameters -Name Element, Title, Text, Tour, ButtonText, NoButton, BeaconSide, BeaconAlign, OffsetX, OffsetY, NoAnimation, Side, Align, Version, ClassName, Style
    if ($Content) { $hint.content = @(& $Content) }
    $hint
}
