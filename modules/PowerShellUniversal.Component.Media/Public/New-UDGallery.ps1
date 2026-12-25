function New-UDGallery {
    <#
    .SYNOPSIS
        Shows pictures side by side, and each one in full size after a click.
    .DESCRIPTION
        In full size, the reader pages with the arrow keys or by touch, zooms, sees the texts and can fill the whole screen. The gallery
        stands on PSU's own New-UDPaper, as a table does; -NoCard leaves it out.

        Get-UDElement returns count, open, and index and value of the enlarged picture.
    .PARAMETER Images
        The pictures of New-UDGalleryImage, or a script block that returns them.
    .PARAMETER Id
        The component's id.
    .PARAMETER Layout
        Grid (default): squares, cut to fit. Rows: whole pictures in rows of about one height. Columns:
        whole pictures in columns of one height. Masonry: whole pictures in columns, each as high as it gets. All but Grid need the width and height of each picture and load the pictures
        that come without them first.
    .PARAMETER AllowedUrl
        The web addresses pictures may come from, each with everything below it, besides the app's own server. Without it,
        they may come from anywhere, as with New-UDImage. Give it when the addresses come from data others write. An empty list
        allows the app's own server only. A server can still redirect to another one.
    .PARAMETER NoLightbox
        A click only runs -OnClick and enlarges nothing. Not together with -Tools, -Loop and -Interval.
    .PARAMETER Tools
        What a picture in full size offers: Zoom, FullScreen, Counter and Thumbnails (these four by default),
        Slideshow, Download, Rotate and Captions, a button that hides and shows the texts. An empty list leaves the arrows and the close button.
        Not together with -NoLightbox.
    .PARAMETER Loop
        In full size, the first picture follows the last one. Not together with -NoLightbox.
    .PARAMETER Interval
        Seconds each picture stays in the slideshow: 5 without it. Only with Slideshow in -Tools.
    .PARAMETER FullWidth
        Lets the gallery reach from edge to edge of the page, over its padding, and without a card. Put it directly
        on the page, not into a card, a column or a tab.
    .PARAMETER NoCard
        Leaves out the card around the gallery, such as inside a card of the app.
    .PARAMETER Locale
        The language of the controls, such as de-DE. Without it, the browser's.
    .PARAMETER Labels
        Texts of the controls to replace: blocked, noImages, image, open, lightbox, position, previousImage, nextImage,
        close, zoomIn, zoomOut, fullScreen, exitFullScreen,
        playSlideshow, pauseSlideshow, download, downloadFailed, rotateLeft, rotateRight, thumbnails, showCaptions, hideCaptions.
    .PARAMETER ClassName
        A CSS class for the outer element.
    .PARAMETER Style
        CSS for the outer element.
    .PARAMETER OnClick
        Runs when the reader clicks a picture. $EventData has index, value and title.
    .EXAMPLE
        New-UDGallery -Images {
            New-UDGalleryImage -Image '/assets/rack-1.jpg' -Alt 'Rack 1 from the front' -Title 'Rack 1'
            New-UDGalleryImage -Image '/assets/rack-2.jpg' -Alt 'Rack 2 from the front' -Title 'Rack 2'
        }
    .OUTPUTS
        System.Collections.Hashtable
    #>
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding(DefaultParameterSetName = 'Lightbox')]
    [OutputType([hashtable])]
    param(
        [Parameter(Mandatory, Position = 0)][AllowNull()][AllowEmptyCollection()][object]$Images,
        [string]$Id = [guid]::NewGuid().ToString(),
        [ValidateSet('Grid', 'Rows', 'Columns', 'Masonry')][string]$Layout = 'Grid',
        [ValidateScript({ Test-PSUComponentAddress $_ })][string[]]$AllowedUrl,
        [Parameter(ParameterSetName = 'NoLightbox')][switch]$NoLightbox,
        [Parameter(ParameterSetName = 'Lightbox')][AllowEmptyCollection()][ValidateSet('Zoom', 'FullScreen', 'Counter', 'Thumbnails', 'Slideshow', 'Download', 'Rotate', 'Captions')][string[]]$Tools = @('Zoom', 'FullScreen', 'Counter', 'Thumbnails'),
        [Parameter(ParameterSetName = 'Lightbox')][switch]$Loop,
        [Parameter(ParameterSetName = 'Lightbox')][ValidateRange(1, 3600)][double]$Interval = 5,
        [switch]$FullWidth,
        [switch]$NoCard,
        [ValidatePattern('^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$')][string]$Locale,
        [hashtable]$Labels,
        [string]$ClassName,
        [hashtable]$Style,
        [Endpoint]$OnClick
    )
    Assert-UDMediaLabel -Command 'New-UDGallery' -Labels $Labels -Known 'blocked', 'noImages', 'image', 'open', 'lightbox', 'position', 'previousImage', 'nextImage', 'close', 'zoomIn', 'zoomOut', 'fullScreen', 'exitFullScreen', 'playSlideshow', 'pauseSlideshow', 'download', 'downloadFailed', 'rotateLeft', 'rotateRight', 'thumbnails', 'showCaptions', 'hideCaptions'
    if ($PSBoundParameters.ContainsKey('Interval') -and 'Slideshow' -notin $Tools) { Stop-UDMedia -Id 'Parameters' -Message 'New-UDGallery: -Interval needs Slideshow in -Tools.' }
    $component = @{
        type     = 'ud-gallery'
        id       = $Id
        assetId  = $Script:AssetId
        isPlugin = $true
        images   = Get-UDMediaPart -InputObject $Images -Kind 'galleryImage' -Hint 'New-UDGallery: -Images takes the pictures of New-UDGalleryImage.'
        layout   = $Layout.ToLowerInvariant()
        lightbox = -not $NoLightbox
        interval = $Interval
        tools    = @($Tools | ForEach-Object ToLowerInvariant)
        card     = -not ($NoCard -or $FullWidth)
    }
    Add-UDMediaProp -Component $component -Bound $PSBoundParameters -Name AllowedUrl, FullWidth, Loop, Locale, Labels, ClassName, Style -Endpoint OnClick -Cmdlet $PSCmdlet
    $component
}
