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
    .PARAMETER Controls
        Where arrows and dots stand: Below the slides (default), Over them (types Slides and
        Thumbnails; the others show them below), or None. Touch, mouse and
        arrow keys work in every case.
    .PARAMETER Index
        The slide to begin with, counted from 0.
    .PARAMETER Loop
        The arrows go on from the last slide to the first one, and back. -AutoPlay does so in any case.
    .PARAMETER AutoPlay
        Seconds after which the next slide comes by itself. It waits while the mouse or the keyboard focus is in
        the carousel and has a pause button, also with -Controls None. For readers who asked their system for less motion it stays off.
    .PARAMETER Height
        The height of the slides as CSS, such as 320px, or 320 for pixels. Without it, a picture is as high as its width asks for
        and other slides as their content.
    .PARAMETER Label
        What the carousel shows, for screen readers.
    .PARAMETER AllowedUrl
        The web addresses pictures may come from, each with everything below it, besides the app's own server. Without it,
        they may come from anywhere, as with New-UDImage. Give it when the addresses come from data others write. An empty list
        allows the app's own server only.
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
    [CmdletBinding()]
    [OutputType([hashtable])]
    param(
        [Parameter(Mandatory, Position = 0)][AllowNull()][AllowEmptyCollection()][object]$Slides,
        [string]$Id = [guid]::NewGuid().ToString(),
        [ValidateSet('Slides', 'Cards', 'Coverflow', 'Stack', 'Thumbnails')][string]$Type = 'Slides',
        [ValidateSet('Below', 'Over', 'None')][string]$Controls = 'Below',
        [ValidateRange(0, [int]::MaxValue)][int]$Index,
        [switch]$Loop,
        [ValidateRange(1, 3600)][double]$AutoPlay,
        [string]$Height,
        [string]$Label,
        [ValidateScript({ Test-PSUComponentAddress $_ })][string[]]$AllowedUrl,
        [switch]$NoCard,
        [ValidatePattern('^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$')][string]$Locale,
        [hashtable]$Labels,
        [string]$ClassName,
        [hashtable]$Style,
        [Endpoint]$OnClick,
        [Endpoint]$OnChange
    )
    Assert-UDMediaLabel -Command 'New-UDCarousel' -Labels $Labels -Known 'carousel', 'previous', 'next', 'goTo', 'slide', 'slideRole', 'play', 'pause', 'empty', 'blocked'
    $component = @{
        type         = 'ud-carousel'
        id           = $Id
        assetId      = $Script:AssetId
        isPlugin     = $true
        slides       = Get-UDMediaPart -InputObject $Slides -Kind 'slide' -Hint 'New-UDCarousel: -Slides takes the slides of New-UDCarouselSlide. Put another component into one with New-UDCarouselSlide -Content { ... }.'
        # "type" names the component itself
        carouselType = $Type.ToLowerInvariant()
        controls     = $Controls.ToLowerInvariant()
        card         = -not $NoCard
    }
    Add-UDMediaProp -Component $component -Bound $PSBoundParameters -Name AllowedUrl, Index, Loop, AutoPlay, Height, Label, Locale, Labels, ClassName, Style -Endpoint OnClick, OnChange -Cmdlet $PSCmdlet
    $component
}
