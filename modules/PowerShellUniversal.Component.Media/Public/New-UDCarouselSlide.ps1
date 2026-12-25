function New-UDCarouselSlide {
    <#
    .SYNOPSIS
        One slide of New-UDCarousel: a picture with a title, a text and a link, or PSU components.
    .PARAMETER Image
        The address of a picture: a published folder of the app, such as /assets/berlin.jpg, or a web address.
    .PARAMETER Alt
        What the picture shows, for readers who cannot see it. Shown when the picture cannot be loaded.
    .PARAMETER Title
        The slide's heading.
    .PARAMETER Text
        A text below the heading.
    .PARAMETER Href
        A link: an app path such as /sites/berlin opens in the page, a web address in a new tab.
    .PARAMETER LinkText
        The link's text. Without it, the title. A slide without -Href has no link and shows no text for one.
    .PARAMETER Content
        PSU components, below picture and text when the slide has them.
    .PARAMETER Thumbnail
        A smaller picture for the strip of -Type Thumbnails. Without it, the strip shows -Image.
    .PARAMETER Value
        What -OnClick and -OnChange get for this slide, such as an id.
    .EXAMPLE
        New-UDCarouselSlide -Image '/assets/berlin.jpg' -Alt 'The Berlin office' -Title 'Berlin' -Href '/sites/berlin' -LinkText 'Open the site'
    .OUTPUTS
        System.Collections.Hashtable
    #>
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    [OutputType([hashtable])]
    param(
        [string]$Image,
        [string]$Alt,
        [string]$Title,
        [string]$Text,
        [string]$Href,
        [string]$LinkText,
        [scriptblock]$Content,
        [string]$Thumbnail,
        [object]$Value
    )
    if ($Image -and -not $PSBoundParameters.ContainsKey('Alt')) {
        # the line instead of the address, which may hold a token
        Write-Warning ('New-UDCarouselSlide in line {0}: the picture has no -Alt. Say what it shows, or give an empty text when it only decorates.' -f $MyInvocation.ScriptLineNumber)
    }
    $slide = @{ part = 'slide' }
    Add-UDMediaProp -Component $slide -Bound $PSBoundParameters -Name Image, Alt, Title, Text, Href, LinkText, Thumbnail, Value
    if ($Content) { $slide.content = @(& $Content) }
    $slide
}
