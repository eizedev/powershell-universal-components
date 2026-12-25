function New-UDCarousel {
    <#
    .SYNOPSIS
        Shows slides one after another: pictures with a text, or PSU components.
    .DESCRIPTION
        Built on Swiper. The reader turns the slides with the arrows and dots, by touch, with the mouse or with
        the arrow keys. The carousel stands on PSU's own New-UDPaper, as a table does; -NoCard leaves it out.

        Get-UDElement returns the slide shown: index, value and count. Set-UDElement -Properties @{ index = 2 }
        shows another one; the first slide is 0.
    .PARAMETER Slides
        The slides of New-UDCarouselSlide, or a script block that returns them.
    .PARAMETER Id
        The component's id.
    .PARAMETER Type
        Slides (default): one slide over the whole width. Cards: as many beside each other as fit. Coverflow: a
        row in depth with the current slide in front. Stack: a pile of cards. Thumbnails: Slides with a
        strip of small pictures below.
    .PARAMETER Effect
        How one slide gives way to the next, only with the types Slides and Thumbnails: Slide (default), Fade or Flip.
    .PARAMETER Duration
        How long that takes, in milliseconds: 400 without it.
    .PARAMETER MouseWheel
        The mouse wheel turns the slides too. A part of a slide that scrolls does so first, and at the first and the last slide the page scrolls on.
    .PARAMETER Controls
        Where arrows and dots stand: Below the slides (default), Over them (only with the types Slides and
        Thumbnails), or None. Touch, mouse and arrow keys work in every case.
    .PARAMETER Index
        The slide to begin with, counted from 0.
    .PARAMETER Loop
        The arrows go on from the last slide to the first one, and back. -AutoPlay does so in any case.
    .PARAMETER AutoPlay
        The next slide comes by itself. The change waits while the mouse or the keyboard focus is in the carousel and
        has a pause button, also with -Controls None; -NoPauseButton leaves it out. For readers who asked their
        system for less motion it stays off.
    .PARAMETER Interval
        Seconds each slide stays: 5 without it. Only with -AutoPlay.
    .PARAMETER NoPauseButton
        Leaves out the pause button, such as on a wall screen without mouse and keyboard. Keep it where people read
        the page: some need to stop what moves. Only with -AutoPlay.
    .PARAMETER Height
        The height of the slides as CSS, such as 320px, or 320 for pixels. Without it, a picture is 16 to 9 and at most 480px
        high, and other slides are as high as their content.
    .PARAMETER Label
        What the carousel shows, for screen readers.
    .PARAMETER AllowedUrl
        The web addresses pictures may come from, each with everything below it, besides the app's own server. Without it,
        they may come from anywhere, as with New-UDImage. Give it when the addresses come from data others write. An empty list
        allows the app's own server only. A server can still redirect to another one.
    .PARAMETER FullWidth
        Lets the carousel reach from edge to edge of the page, over its padding, and without a card. Put it directly
        on the page, not into a card, a column or a tab.
    .PARAMETER NoCard
        Leaves out the card around the carousel, such as inside a card of the app.
    .PARAMETER Locale
        The language of the controls, such as de-DE. Without it, the browser's.
    .PARAMETER Labels
        Texts of the controls to replace: carousel, previous, next, goTo, slide, slideRole,
        play, pause, empty, blocked.
    .PARAMETER ClassName
        A CSS class for the outer element.
    .PARAMETER Style
        CSS for the outer element.
    .PARAMETER OnClick
        Runs when the reader clicks a slide. $EventData has index, value and title.
    .PARAMETER ShowClickHint
        Shows a small arrow on each slide, only together with -OnClick, so that readers see without a mouse that a click does something.
    .PARAMETER OnChange
        Runs when another slide is shown. $EventData has index and value.
    .EXAMPLE
        New-UDCarousel -Loop -Slides {
            New-UDCarouselSlide -Image '/assets/berlin.jpg' -Alt 'The Berlin office' -Title 'Berlin'
            New-UDCarouselSlide -Content { New-UDTypography -Text 'Any PSU component' }
        }
    .EXAMPLE
        New-UDCarousel -Type Cards -Slides (Get-Site | ForEach-Object { New-UDCarouselSlide -Image $_.Photo -Alt $_.Name -Title $_.Name -Value $_.Id }) -OnClick {
            Show-UDToast -Message $EventData.value
        }
    .OUTPUTS
        System.Collections.Hashtable
    #>
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding(DefaultParameterSetName = 'Manual')]
    [OutputType([hashtable])]
    param(
        [Parameter(Mandatory, Position = 0)][AllowNull()][AllowEmptyCollection()][object]$Slides,
        [string]$Id = [guid]::NewGuid().ToString(),
        [ValidateSet('Slides', 'Cards', 'Coverflow', 'Stack', 'Thumbnails')][string]$Type = 'Slides',
        [ValidateSet('Slide', 'Fade', 'Flip')][string]$Effect = 'Slide',
        [ValidateRange(0, 10000)][int]$Duration,
        [switch]$MouseWheel,
        [ValidateSet('Below', 'Over', 'None')][string]$Controls = 'Below',
        [ValidateRange(0, [int]::MaxValue)][int]$Index,
        [switch]$Loop,
        [Parameter(ParameterSetName = 'AutoPlay')][switch]$AutoPlay,
        [Parameter(ParameterSetName = 'AutoPlay')][ValidateRange(1, 3600)][double]$Interval = 5,
        [Parameter(ParameterSetName = 'AutoPlay')][switch]$NoPauseButton,
        [string]$Height,
        [string]$Label,
        [ValidateScript({ Test-PSUComponentAddress $_ })][string[]]$AllowedUrl,
        [switch]$FullWidth,
        [switch]$NoCard,
        [ValidatePattern('^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$')][string]$Locale,
        [hashtable]$Labels,
        [string]$ClassName,
        [hashtable]$Style,
        [switch]$ShowClickHint,
        [Endpoint]$OnClick,
        [Endpoint]$OnChange
    )
    Assert-UDMediaLabel -Command 'New-UDCarousel' -Labels $Labels -Known 'carousel', 'previous', 'next', 'goTo', 'slide', 'slideRole', 'play', 'pause', 'empty', 'blocked'
    # not a mandatory parameter: PSU would ask the reader of the app for it in a dialog
    if (-not $PSBoundParameters.ContainsKey('AutoPlay') -and ($NoPauseButton -or $PSBoundParameters.ContainsKey('Interval'))) { Stop-UDMedia -Id 'Parameters' -Message 'New-UDCarousel: -Interval and -NoPauseButton need -AutoPlay.' }
    # what depends on a value, a parameter set cannot say
    if ($ShowClickHint -and -not $OnClick) { Stop-UDMedia -Id 'Parameters' -Message 'New-UDCarousel: -ShowClickHint needs -OnClick.' }
    if ($Type -notin 'Slides', 'Thumbnails') {
        if ($Effect -ne 'Slide') { Stop-UDMedia -Id 'Parameters' -Message "New-UDCarousel: -Effect $Effect needs -Type Slides or Thumbnails, not $Type." }
        if ($Controls -eq 'Over') { Stop-UDMedia -Id 'Parameters' -Message "New-UDCarousel: -Controls Over needs -Type Slides or Thumbnails, not $Type." }
    }
    $component = @{
        type         = 'ud-carousel'
        id           = $Id
        assetId      = $Script:AssetId
        isPlugin     = $true
        slides       = Get-UDMediaPart -InputObject $Slides -Kind 'slide' -Hint 'New-UDCarousel: -Slides takes the slides of New-UDCarouselSlide. Put another component into one with New-UDCarouselSlide -Content { ... }.'
        # "type" names the component itself
        carouselType = $Type.ToLowerInvariant()
        effect       = $Effect.ToLowerInvariant()
        controls     = $Controls.ToLowerInvariant()
        card         = -not ($NoCard -or $FullWidth)
    }
    Add-UDMediaProp -Component $component -Bound $PSBoundParameters -Name AllowedUrl, FullWidth, Duration, MouseWheel, Index, Loop, NoPauseButton, ShowClickHint, Height, Label, Locale, Labels, ClassName, Style -Endpoint OnClick, OnChange -Cmdlet $PSCmdlet
    if ($AutoPlay) { $component.autoPlay = $Interval }
    $component
}
