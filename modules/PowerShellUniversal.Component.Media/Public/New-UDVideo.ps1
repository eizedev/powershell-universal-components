function New-UDVideo {
    <#
    .SYNOPSIS
        Plays a video file in the Video.js player.
    .DESCRIPTION
        For files the browser can play, best MP4 with H.264, from the app's own server or a web address. The
        player stands on PSU's own New-UDPaper, as a table does; -NoCard leaves it out.

        Get-UDElement returns time and duration in seconds, and playing.
    .PARAMETER Source
        The address of the video file, such as /assets/tour.mp4. In a film from a published folder of PSU, readers
        cannot jump in every browser: a web server that answers requests for a part of a file avoids that.
    .PARAMETER Id
        The component's id.
    .PARAMETER Title
        A heading below the video.
    .PARAMETER Text
        A text below the heading.
    .PARAMETER Label
        What the video shows, for screen readers. Without it, the title.
    .PARAMETER Poster
        The address of a picture to show before the start. Without it, an iPhone shows a black area.
    .PARAMETER Captions
        Subtitles as WebVTT files: hashtables with source, language (such as de) and label.
    .PARAMETER ShowCaptions
        Starts with the first subtitles switched on. What the reader chooses wins. Only with -Captions.
    .PARAMETER AutoPlay
        Starts by itself, without sound, since browsers allow it only so. For readers who asked their system
        for less motion it stays off.
    .PARAMETER Muted
        Starts without sound.
    .PARAMETER Loop
        Begins again at the end.
    .PARAMETER Height
        The height as CSS, such as 320px, or 320 for pixels. Without it, 16 to 9 of the width, at most 480px.
    .PARAMETER AllowedUrl
        The web addresses the video, its picture and subtitles may come from, each with everything below it, besides the
        app's own server. Without it, they may come from anywhere. Give it when the addresses come from data
        others write. An empty list allows the app's own server only. With it, a video given as data: text is not
        loaded. A server can still redirect to another one, and a video there can name others.
    .PARAMETER FullWidth
        Lets the video reach from edge to edge of the page, over its padding, and without a card. Put it directly
        on the page, not into a card, a column or a tab.
    .PARAMETER NoCard
        Leaves out the card around the video, such as inside a card of the app.
    .PARAMETER Locale
        The language of the player, such as de-DE. Without it, the browser's. English and German are included.
    .PARAMETER Labels
        The text to replace: videoFailed, shown in the place of a video that does not load.
    .PARAMETER ClassName
        A CSS class for the outer element.
    .PARAMETER Style
        CSS for the outer element.
    .PARAMETER OnPlay
        Runs when the video starts or goes on. $EventData has id and time.
    .PARAMETER OnPause
        Runs when the reader stops the video. $EventData has id and time.
    .PARAMETER OnEnd
        Runs when the video has reached its end, such as to go on to the next step. Not together with -Loop.
    .EXAMPLE
        New-UDVideo -Source '/assets/tour.mp4' -Title 'A tour of the data center' -Poster '/assets/tour.jpg' -Captions @{ source = '/assets/tour.de.vtt'; language = 'de'; label = 'Deutsch' }
    .OUTPUTS
        System.Collections.Hashtable
    #>
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding(DefaultParameterSetName = 'NoCaptions')]
    [OutputType([hashtable])]
    param(
        [Parameter(Mandatory, Position = 0)][string]$Source,
        [string]$Id = [guid]::NewGuid().ToString(),
        [string]$Title,
        [string]$Text,
        [string]$Label,
        [string]$Poster,
        [Parameter(ParameterSetName = 'Captions')][hashtable[]]$Captions,
        [Parameter(ParameterSetName = 'Captions')][switch]$ShowCaptions,
        [switch]$AutoPlay,
        [switch]$Muted,
        [switch]$Loop,
        [string]$Height,
        [ValidateScript({ Test-PSUComponentAddress $_ })][string[]]$AllowedUrl,
        [switch]$FullWidth,
        [switch]$NoCard,
        [ValidatePattern('^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$')][string]$Locale,
        [hashtable]$Labels,
        [string]$ClassName,
        [hashtable]$Style,
        [Endpoint]$OnPlay,
        [Endpoint]$OnPause,
        [Endpoint]$OnEnd
    )
    Assert-UDMediaLabel -Command 'New-UDVideo' -Labels $Labels -Known 'videoFailed'
    # not a mandatory parameter: PSU would ask the reader of the app for it in a dialog
    if ($ShowCaptions -and -not $PSBoundParameters.ContainsKey('Captions')) { Stop-UDMedia -Id 'Parameters' -Message 'New-UDVideo: -ShowCaptions needs -Captions.' }
    if ($Loop -and $OnEnd) { Stop-UDMedia -Id 'Parameters' -Message 'New-UDVideo: -OnEnd never runs with -Loop. Leave one of them out.' }
    $component = @{
        # PSU has a player of its own under the type video
        type     = 'ud-media-video'
        id       = $Id
        assetId  = $Script:AssetId
        isPlugin = $true
        source   = $Source
        label    = $Label ? $Label : $Title
        captions = @(foreach ($track in $Captions) {
                if (-not $track.source -or -not $track.language) { Stop-UDMedia -Id 'Captions' -Message 'New-UDVideo: each entry of -Captions needs a source, the address of a WebVTT file, and a language, such as de.' }
                @{ source = [string]$track.source; language = [string]$track.language; label = [string]$track.label }
            })
        card     = -not ($NoCard -or $FullWidth)
    }
    Add-UDMediaProp -Component $component -Bound $PSBoundParameters -Name AllowedUrl, FullWidth, Title, Text, Poster, ShowCaptions, AutoPlay, Muted, Loop, Height, Locale, Labels, ClassName, Style -Endpoint OnPlay, OnPause, OnEnd -Cmdlet $PSCmdlet
    $component
}
