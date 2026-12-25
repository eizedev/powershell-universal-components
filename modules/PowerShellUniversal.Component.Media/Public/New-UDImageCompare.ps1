function New-UDImageCompare {
    <#
    .SYNOPSIS
        Lays two pictures over each other, with a divider the reader moves: before and after.
    .DESCRIPTION
        The divider follows the mouse, a finger and the arrow keys. The component stands on PSU's own
        New-UDPaper, as a table does; -NoCard leaves it out. Get-UDElement returns the divider's position.
    .PARAMETER Before
        The address of the picture on the left, or on top with -Vertical.
    .PARAMETER After
        The address of the picture on the right, or below.
    .PARAMETER Id
        The component's id.
    .PARAMETER BeforeAlt
        What the first picture shows, for readers who cannot see it. Without it, its label.
    .PARAMETER AfterAlt
        What the second picture shows.
    .PARAMETER BeforeLabel
        The text on the first picture. Without it, "Before" in the reader's language.
    .PARAMETER AfterLabel
        The text on the second picture. Without it, "After" in the reader's language.
    .PARAMETER Position
        Where the divider begins, in percent from the left or the top. Without it, 50.
        Set-UDElement -Properties @{ position = 50 } moves it later.
    .PARAMETER Vertical
        The divider moves up and down.
    .PARAMETER HandleOnly
        Only the grip moves the line, not a click elsewhere on the pictures. On a touch screen that is always so.
        Not together with -MoveOnHover.
    .PARAMETER MoveOnHover
        The line follows the mouse without a click. Not together with -HandleOnly.
    .PARAMETER KeyboardStep
        How far an arrow key moves the line, in percent: 5 without it.
    .PARAMETER Height
        The height as CSS, such as 320px, or 320 for pixels. Without it, 16 to 9 of the width, at most 480px.
    .PARAMETER AllowedUrl
        The web addresses pictures may come from, each with everything below it, besides the app's own server. Without it,
        they may come from anywhere, as with New-UDImage. Give it when the addresses come from data others write. An empty list
        allows the app's own server only. A server can still redirect to another one.
    .PARAMETER FullWidth
        Lets the pictures reach from edge to edge of the page, over its padding, and without a card. Put it directly
        on the page, not into a card, a column or a tab.
    .PARAMETER NoCard
        Leaves out the card around the pictures, such as inside a card of the app.
    .PARAMETER Locale
        The language of the texts, such as de-DE. Without it, the browser's.
    .PARAMETER Labels
        Texts to replace: before, after, divider (the name of the line for a screen reader), blocked.
    .PARAMETER ClassName
        A CSS class for the outer element.
    .PARAMETER Style
        CSS for the outer element.
    .EXAMPLE
        New-UDImageCompare -Before '/assets/rack-old.jpg' -After '/assets/rack-new.jpg' -BeforeAlt 'Loose cables' -AfterAlt 'Cables in ducts'
    .OUTPUTS
        System.Collections.Hashtable
    #>
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding(DefaultParameterSetName = 'Drag')]
    [OutputType([hashtable])]
    param(
        [Parameter(Mandatory, Position = 0)][string]$Before,
        [Parameter(Mandatory, Position = 1)][string]$After,
        [string]$Id = [guid]::NewGuid().ToString(),
        [string]$BeforeAlt,
        [string]$AfterAlt,
        [string]$BeforeLabel,
        [string]$AfterLabel,
        [ValidateRange(0, 100)][int]$Position,
        [switch]$Vertical,
        [Parameter(ParameterSetName = 'Drag')][switch]$HandleOnly,
        [Parameter(ParameterSetName = 'MoveOnHover')][switch]$MoveOnHover,
        [ValidateRange(1, 100)][int]$KeyboardStep,
        [string]$Height,
        [ValidateScript({ Test-PSUComponentAddress $_ })][string[]]$AllowedUrl,
        [switch]$FullWidth,
        [switch]$NoCard,
        [ValidatePattern('^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$')][string]$Locale,
        [hashtable]$Labels,
        [string]$ClassName,
        [hashtable]$Style
    )
    Assert-UDMediaLabel -Command 'New-UDImageCompare' -Labels $Labels -Known 'before', 'after', 'divider', 'blocked'
    $component = @{
        type     = 'ud-image-compare'
        id       = $Id
        assetId  = $Script:AssetId
        isPlugin = $true
        before   = $Before
        after    = $After
        card     = -not ($NoCard -or $FullWidth)
    }
    Add-UDMediaProp -Component $component -Bound $PSBoundParameters -Name AllowedUrl, FullWidth, HandleOnly, MoveOnHover, KeyboardStep, BeforeAlt, AfterAlt, BeforeLabel, AfterLabel, Position, Vertical, Height, Locale, Labels, ClassName, Style
    $component
}
