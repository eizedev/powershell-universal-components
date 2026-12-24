<#
    Showcase app for PowerShellUniversal.Component.Media: key figures, carousels, galleries, two pictures to
    compare and a video. The figures are invented; the pictures and the film are drawings that come with the
    module.

    In an app of your own, publish a folder with your pictures (New-PSUPublishedFolder) and give their
    addresses, such as '/assets/berlin.jpg'. A module cannot publish a folder, so this app puts its files into
    the page as data: addresses (Get-ShowcaseFile).

    Use it through the module (an app's content is then: New-UDMediaShowcase), or copy parts of this file.
#>

# the built module carries the files in Media/; in the source tree they lie with the documentation site
$media = @((Join-Path $PSScriptRoot '..' 'Media'), (Join-Path $PSScriptRoot '..' '..' '..' 'docs' 'assets' 'media')) | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
# -Width cuts a drawing of 1280 x 720 to its middle, for pictures of several shapes
function Get-ShowcaseFile([string]$Name, [int]$Width) {
    $type = @{ '.svg' = 'image/svg+xml'; '.mp4' = 'video/mp4'; '.jpg' = 'image/jpeg'; '.vtt' = 'text/vtt' }[[System.IO.Path]::GetExtension($Name)]
    $bytes = [System.IO.File]::ReadAllBytes((Join-Path $media $Name))
    if ($Width) { $bytes = [System.Text.Encoding]::UTF8.GetBytes([System.Text.Encoding]::UTF8.GetString($bytes).Replace('width="1280" height="720" viewBox="0 0 1280 720"', "width=""$Width"" height=""720"" viewBox=""$((1280 - $Width) / 2) 0 $Width 720""")) }
    'data:{0};base64,{1}' -f $type, [Convert]::ToBase64String($bytes)
}

$sites = @(
    [pscustomobject]@{ Name = 'Berlin'; Servers = 42; Contact = 'Team Infrastructure'; Text = 'The main data center.' }
    [pscustomobject]@{ Name = 'Hamburg'; Servers = 28; Contact = 'Team Storage'; Text = 'Backups and the archive.' }
    [pscustomobject]@{ Name = 'Paris'; Servers = 19; Contact = 'Team Windows'; Text = 'The branch in the west.' }
    [pscustomobject]@{ Name = 'Oslo'; Servers = 23; Contact = 'Team Linux'; Text = 'Cooled with air from outside.' }
    [pscustomobject]@{ Name = 'Rome'; Servers = 9; Contact = 'Team Windows'; Text = 'The smallest server room.' }
    [pscustomobject]@{ Name = 'Madrid'; Servers = 7; Contact = 'Team Linux'; Text = 'New since this autumn.' }
)
$widths = @{ Berlin = 1280; Hamburg = 720; Paris = 540; Oslo = 960; Rome = 1280; Madrid = 720 }
foreach ($site in $sites) {
    $file = "$($site.Name.ToLowerInvariant()).svg"
    $site | Add-Member -NotePropertyMembers @{ Picture = Get-ShowcaseFile $file; Cut = Get-ShowcaseFile $file -Width $widths[$site.Name]; Width = $widths[$site.Name] }
}

# read here and not on the pages: PSU gives a page this script's variables, but not its functions
$racks = @{ Before = Get-ShowcaseFile 'rack-before.svg'; After = Get-ShowcaseFile 'rack-after.svg' }
$film = @{
    Source   = Get-ShowcaseFile 'tour.mp4'
    Poster   = Get-ShowcaseFile 'tour.jpg'
    Captions = @{ source = Get-ShowcaseFile 'tour.en.vtt'; language = 'en'; label = 'English' }, @{ source = Get-ShowcaseFile 'tour.de.vtt'; language = 'de'; label = 'Deutsch' }
}

# a heading and one sentence above each component, with room around them
$heading = @{ Variant = 'h6'; Style = @{ margin = '24px 8px 4px'; fontSize = '18px'; fontWeight = 600 } }
$sentence = @{ Variant = 'body2'; Style = @{ margin = '0 8px 8px' } }

New-UDApp -Title 'Media for PowerShell Universal' -Pages @(
    New-UDPage -Name 'Key figures' -Url '/numbers' -DefaultHomePage -Content {
        New-UDTypography @heading -Text 'How are the servers doing?'
        New-UDTypography @sentence -Text 'The figures change every five seconds. Click one.'
        New-UDDynamic -Id 'figures' -AutoRefresh -AutoRefreshInterval 5 -Content {
            $running = Get-Random -Minimum 120 -Maximum 129
            $chosen = { Show-UDToast -Message "$($EventData.label): $($EventData.value)" }
            New-UDNumberGroup -Id 'today' -Content {
                New-UDNumber -Id 'running' -Value $running -Suffix '/ 128' -Label 'Servers running' -Text 'right now' -Icon (New-UDIcon -Icon Server) -OnClick $chosen
                New-UDNumber -Id 'available' -Value (Get-Random -Minimum 0.9985 -Maximum 0.9999) -Label 'Availability' -Format 'percent:2' -Text 'this month' -Icon (New-UDIcon -Icon Heartbeat) -OnClick $chosen
                New-UDNumber -Id 'incidents' -Value (Get-Random -Minimum 1 -Maximum 9) -Label 'Open incidents' -Change -2 -LowerIsBetter -ChangeText 'since yesterday' -Icon (New-UDIcon -Icon Bell) -OnClick $chosen
                New-UDNumber -Id 'backup' -Value (Get-Random -Minimum 1.4e12 -Maximum 1.7e12) -Label 'Backups' -Format 'bytes' -Text 'last night' -Icon (New-UDIcon -Icon Database) -OnClick $chosen
            }
        }
        New-UDTypography @heading -Text 'Can a number stand inside a card of my own?'
        New-UDTypography @sentence -Text 'With -NoCard it leaves out its own.'
        New-UDCard -Id 'costs' -Title 'Costs in December' -Content {
            New-UDNumber -Id 'cost' -Value 48250.5 -Label 'All sites' -Format 'currency:EUR' -Change -1200 -LowerIsBetter -ChangeText 'since November' -Size Large -NoCard
        }
    }
    New-UDPage -Name 'Carousel' -Url '/carousel' -Content {
        $slides = {
            foreach ($site in $sites) { New-UDCarouselSlide -Image $site.Picture -Alt "Drawing of $($site.Name)" -Title $site.Name -Text $site.Text -Value $site.Name }
        }
        New-UDTypography @heading -Text 'What do our sites look like?'
        New-UDTypography @sentence -Text 'It changes by itself every five seconds and stops while the mouse is on it.'
        New-UDCarousel -Id 'wide' -Label 'Sites' -Height '360px' -Loop -AutoPlay 5 -Slides $slides
        New-UDTypography @heading -Text 'Who looks after which site?'
        New-UDTypography @sentence -Text 'The slides hold PSU components, here a number and a button.'
        New-UDCarousel -Id 'cards' -Label 'Servers per site' -Type Cards -Slides {
            foreach ($site in $sites) {
                New-UDCarouselSlide -Value $site.Name -Content {
                    New-UDNumber -Id "servers-$($site.Name)" -Value $site.Servers -Label $site.Name -Text $site.Contact -NoCard
                    New-UDButton -Id "call-$($site.Name)" -Text 'Contact' -Style @{ margin = '8px 0 0' } -OnClick { Show-UDToast -Message "Contact: $($site.Contact)" }
                }
            }
        }
        New-UDTypography @heading -Text 'Which type of carousel fits my page?'
        New-UDTypography @sentence -Text 'Coverflow: the neighbours stand turned at the sides.'
        New-UDCarousel -Id 'coverflow' -Label 'Sites, coverflow' -Type Coverflow -Index 2 -Slides $slides
        New-UDTypography @sentence -Text 'Stack: one slide on the others.'
        New-UDCarousel -Id 'stack' -Label 'Sites, stack' -Type Stack -Slides $slides
        New-UDTypography @sentence -Text 'Thumbnails: all slides as small pictures below, here with the controls over the picture.'
        New-UDCarousel -Id 'thumbnails' -Label 'Sites, thumbnails' -Type Thumbnails -Controls Over -Height '360px' -Slides $slides
    }
    New-UDPage -Name 'Gallery' -Url '/gallery' -Content {
        $pictures = {
            foreach ($site in $sites) { New-UDGalleryImage -Image $site.Cut -Alt "Drawing of $($site.Name)" -Title $site.Name -Text $site.Text -Width $site.Width -Height 720 -Value $site.Name }
        }
        New-UDTypography @heading -Text 'Which pictures do we have of each site?'
        foreach ($layout in 'Grid', 'Rows', 'Masonry') {
            New-UDTypography @sentence -Text @{ Grid = 'Grid: squares, cut to fit. Click a picture to see all of it.'; Rows = 'Rows: whole pictures in rows of about one height.'; Masonry = 'Masonry: whole pictures in columns.' }[$layout]
            New-UDGallery -Id "gallery-$layout" -Layout $layout -Images $pictures
        }
    }
    New-UDPage -Name 'Before and after' -Url '/compare' -Content {
        New-UDTypography @heading -Text 'What did the weekend change in the server room?'
        New-UDTypography @sentence -Text 'Drag the line, or press the arrow keys on it.'
        New-UDImageCompare -Id 'racks' @racks -BeforeLabel 'Friday' -AfterLabel 'Monday' -BeforeAlt 'Three racks with cables across each other' -AfterAlt 'The same racks with cables along the sides'
    }
    New-UDPage -Name 'Video' -Url '/video' -Content {
        New-UDTypography @heading -Text 'Has everyone seen the safety film?'
        New-UDTypography @sentence -Text 'At the end of the film a script runs, which could note who has seen it.'
        New-UDVideo -Id 'tour' @film -Title 'A walk through the server room' -Text 'Eight seconds, no sound, with subtitles.' -ShowCaptions -OnEnd { Show-UDToast -Message 'Seen to the end.' }
    }
)
