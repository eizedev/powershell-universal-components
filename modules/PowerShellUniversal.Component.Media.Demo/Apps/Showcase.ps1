<#
    Showcase app for PowerShellUniversal.Component.Media: key figures, carousels, galleries, two pictures to
    compare, a video and a start page. The figures are invented; the pictures and the film are drawings that come with the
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
    New-UDPage -Name 'Start page' -Url '/start' -DefaultHomePage -Content {
        New-UDCarousel -Locale en-GB -Id 'hero' -Label 'News' -FullWidth -Height '440px' -Controls Over -Effect Fade -Loop -AutoPlay -Interval 6 -ShowClickHint -Slides {
            New-UDCarouselSlide -Image $sites[0].Picture -Alt 'Drawing of Berlin' -Title 'Welcome to infrastructure' -Text 'Servers, backups and requests in one place.' -Value 'Welcome'
            New-UDCarouselSlide -Image $sites[3].Picture -Alt 'Drawing of Oslo' -Title 'Oslo is live' -Text 'The new site is cooled with air from outside.' -Value 'Oslo'
            New-UDCarouselSlide -Image $sites[5].Picture -Alt 'Drawing of Madrid' -Title 'Madrid gets its own backup' -Text 'From January, its files stay in the building.' -Value 'Madrid'
        } -OnClick { Show-UDToast -Message "News: $($EventData.value)" }
        New-UDNumberGroup -Id 'start-figures' -Style @{ marginTop = '16px' } -Content {
            New-UDNumber -Locale en-GB -Value 127 -Suffix '/ 128' -Label 'Servers running' -Icon (New-UDIcon -Icon Server)
            New-UDNumber -Locale en-GB -Value 0.9991 -Format 'percent:2' -Label 'Availability' -Text 'this month' -Icon (New-UDIcon -Icon Heartbeat)
            New-UDNumber -Locale en-GB -Value 4 -Label 'Open incidents' -Change -2 -LowerIsBetter -ChangeText 'since yesterday' -Icon (New-UDIcon -Icon Bell)
        }
        New-UDGrid -Container -Content {
            foreach ($card in @(
                    @{ Title = 'Order a server'; Text = 'Ready within a day.'; Image = $sites[1].Picture }
                    @{ Title = 'Restore a file'; Text = 'From the last 30 days.'; Image = $sites[4].Picture }
                    @{ Title = 'Report a fault'; Text = 'We answer within an hour.'; Image = $sites[2].Picture }
                )) {
                New-UDGrid -Item -ExtraSmallSize 12 -MediumSize 4 -Content { New-UDCard @card }
            }
        }
    }
    New-UDPage -Name 'Key figures' -Url '/numbers' -Content {
        New-UDTypography @heading -Text 'How are the servers doing?'
        New-UDTypography @sentence -Text 'The figures change every five seconds. Click one.'
        New-UDDynamic -Id 'figures' -AutoRefresh -AutoRefreshInterval 5 -Content {
            $running = Get-Random -Minimum 120 -Maximum 129
            $chosen = { Show-UDToast -Message "$($EventData.label): $($EventData.value)" }
            New-UDNumberGroup -Id 'today' -Content {
                New-UDNumber -Locale en-GB -Id 'running' -Value $running -Suffix '/ 128' -Label 'Servers running' -Text 'right now' -Icon (New-UDIcon -Icon Server) -OnClick $chosen
                New-UDNumber -Locale en-GB -Id 'available' -Value (Get-Random -Minimum 0.9985 -Maximum 0.9999) -Label 'Availability' -Format 'percent:2' -Text 'this month' -Icon (New-UDIcon -Icon Heartbeat) -OnClick $chosen
                New-UDNumber -Locale en-GB -Id 'incidents' -Value (Get-Random -Minimum 1 -Maximum 9) -Label 'Open incidents' -Change -2 -LowerIsBetter -ChangeText 'since yesterday' -Icon (New-UDIcon -Icon Bell) -OnClick $chosen
                New-UDNumber -Locale en-GB -Id 'backup' -Value (Get-Random -Minimum 1.4e12 -Maximum 1.7e12) -Label 'Backups' -Format 'bytes' -Text 'last night' -Icon (New-UDIcon -Icon Database) -OnClick $chosen
            }
        }
        New-UDTypography @heading -Text 'Can a number stand inside a card of my own?'
        New-UDTypography @sentence -Text 'With -NoCard it leaves out its own.'
        New-UDCard -Id 'costs' -Title 'Costs in December' -Content {
            New-UDNumber -Locale en-GB -Id 'cost' -Value 48250.5 -Label 'All sites' -Format 'currency:EUR' -Change -1200 -LowerIsBetter -ChangeText 'since November' -Size Large -NoCard
        }
    }
    New-UDPage -Name 'Carousel' -Url '/carousel' -Content {
        $slides = {
            foreach ($site in $sites) { New-UDCarouselSlide -Image $site.Picture -Alt "Drawing of $($site.Name)" -Title $site.Name -Text $site.Text -Value $site.Name }
        }
        New-UDTypography @heading -Text 'What do our sites look like?'
        New-UDTypography @sentence -Text 'It changes by itself every five seconds and stops while the mouse is on it.'
        New-UDCarousel -Locale en-GB -Id 'wide' -Label 'Sites' -Height '360px' -Loop -AutoPlay -Slides $slides
        New-UDTypography @heading -Text 'Who looks after which site?'
        New-UDTypography @sentence -Text 'The slides hold PSU components, here a number and a button.'
        New-UDCarousel -Locale en-GB -Id 'cards' -Label 'Servers per site' -Type Cards -Slides {
            foreach ($site in $sites) {
                New-UDCarouselSlide -Value $site.Name -Content {
                    New-UDNumber -Locale en-GB -Id "servers-$($site.Name)" -Value $site.Servers -Label $site.Name -Text $site.Contact -NoCard
                    New-UDButton -Id "call-$($site.Name)" -Text 'Contact' -Style @{ margin = '8px 0 0' } -OnClick { Show-UDToast -Message "Contact: $($site.Contact)" }
                }
            }
        }
        New-UDTypography @heading -Text 'Which type of carousel fits my page?'
        New-UDTypography @sentence -Text 'Coverflow: the neighbours stand turned at the sides.'
        New-UDCarousel -Locale en-GB -Id 'coverflow' -Label 'Sites, coverflow' -Type Coverflow -Index 2 -Slides $slides
        New-UDTypography @sentence -Text 'Stack: one slide on the others.'
        New-UDCarousel -Locale en-GB -Id 'stack' -Label 'Sites, stack' -Type Stack -Slides $slides
        New-UDTypography @sentence -Text 'Thumbnails: all slides as small pictures below, here with the controls over the picture.'
        New-UDCarousel -Locale en-GB -Id 'thumbnails' -Label 'Sites, thumbnails' -Type Thumbnails -Controls Over -Height '360px' -Slides $slides
    }
    New-UDPage -Name 'With PSU components' -Url '/psu' -Content {
        New-UDTypography @heading -Text 'What can stand in a slide?'
        New-UDTypography @sentence -Text 'Here a table, a chart, a form and tabs. Sort the table, move the slider, send the form: the slide stays where it is.'
        New-UDCarousel -Locale en-GB -Id 'parts' -Label 'PSU components in slides' -Slides {
            New-UDCarouselSlide -Value 'table' -Content {
                New-UDTable -Id 'parts-table' -Title 'Servers per site' -Data ($sites | Select-Object Name, Servers, Contact) -ShowSort -ShowSearch -ShowPagination -PageSize 5 -RemoveCard -Columns @(
                    New-UDTableColumn -Property Name -Title 'Site' -ShowSort -IncludeInSearch
                    New-UDTableColumn -Property Servers -Title 'Servers' -ShowSort
                    New-UDTableColumn -Property Contact -Title 'Contact' -ShowSort -IncludeInSearch
                )
            }
            New-UDCarouselSlide -Value 'chart' -Content {
                New-UDTypography -Variant h6 -Text 'Servers per site, as a chart'
                New-UDElement -Tag 'div' -Attributes @{ style = @{ height = '320px' } } -Content {
                    New-UDChartJS -Id 'parts-chart' -Type bar -Data $sites -DataProperty Servers -LabelProperty Name -DatasetLabel 'Servers' -BackgroundColor '#1976d2' -Options @{ maintainAspectRatio = $false }
                }
            }
            New-UDCarouselSlide -Value 'form' -Content {
                New-UDTypography -Variant h6 -Text 'Order servers for a site'
                New-UDForm -Id 'parts-form' -SubmitText 'Order' -ButtonVariant contained -Content {
                    New-UDStack -Direction column -Spacing 2 -Content {
                        New-UDSelect -Id 'order-site' -Label 'Site' -DefaultValue 'Berlin' -FullWidth -Option { foreach ($site in $sites) { New-UDSelectOption -Name $site.Name -Value $site.Name } }
                        New-UDTextbox -Id 'order-reason' -Label 'Reason' -FullWidth
                        New-UDSlider -Id 'order-count' -Minimum 1 -Maximum 10 -Value 3 -Marks
                        New-UDSwitch -Id 'order-urgent' -Label 'Urgent'
                    }
                } -OnSubmit { Show-UDToast -Message "Ordered for $($EventData.'order-site'): $($EventData.'order-count')" }
            }
            New-UDCarouselSlide -Value 'tabs' -Content {
                New-UDTabs -Id 'parts-tabs' -Tabs {
                    foreach ($site in $sites[0..2]) { New-UDTab -Text $site.Name -Content { New-UDTypography -Style @{ margin = '16px' } -Text "$($site.Text) Contact: $($site.Contact)." } }
                }
            }
        }
        New-UDTypography @heading -Text 'Can PSU components steer the new ones?'
        New-UDTypography @sentence -Text 'Choose a site, or page through the slides: each side follows the other.'
        New-UDSelect -Id 'steer' -Label 'Site' -DefaultValue 'Berlin' -Option { foreach ($site in $sites) { New-UDSelectOption -Name $site.Name -Value $site.Name } } -OnChange {
            Set-UDElement -Id 'steered' -Properties @{ index = [array]::IndexOf($sites.Name, "$EventData") }
        }
        New-UDCarousel -Locale en-GB -Id 'steered' -Label 'Chosen site' -Height '320px' -Slides {
            foreach ($site in $sites) { New-UDCarouselSlide -Image $site.Picture -Alt "Drawing of $($site.Name)" -Title $site.Name -Text $site.Text -Value $site.Name }
        } -OnChange {
            Set-UDElement -Id 'steer' -Properties @{ value = $EventData.value }
            Set-UDElement -Id 'steered-servers' -Properties @{ value = $sites[$EventData.index].Servers; label = "Servers in $($EventData.value)" }
        }
        New-UDTypography @heading -Text 'How do they look side by side?'
        New-UDTypography @sentence -Text 'Left a number of this module, right a card of PSU. Both show Berlin until you page above, which changes the number.'
        New-UDGrid -Container -Content {
            New-UDGrid -Item -ExtraSmallSize 12 -MediumSize 6 -Content { New-UDNumber -Locale en-GB -Id 'steered-servers' -Value $sites[0].Servers -Label 'Servers in Berlin' -Icon (New-UDIcon -Icon Server) }
            New-UDGrid -Item -ExtraSmallSize 12 -MediumSize 6 -Content { New-UDCard -Id 'plain-card' -Title 'Servers in Berlin' -Content { New-UDTypography -Variant h4 -Text "$($sites[0].Servers)" } }
        }
        New-UDTypography @heading -Text 'Do the new ones work inside PSU components?'
        New-UDTypography @sentence -Text 'Here in tabs, and in a window that a button opens.'
        New-UDButton -Id 'open-compare' -Text 'Compare the racks' -Variant contained -Style @{ margin = '0 8px 8px' } -OnClick {
            Show-UDModal -MaxWidth md -FullWidth -Header { New-UDTypography -Variant h6 -Text 'Friday and Monday' } -Content {
                New-UDImageCompare -Locale en-GB -Id 'modal-racks' @racks -NoCard -BeforeLabel 'Friday' -AfterLabel 'Monday' -BeforeAlt 'Three racks with cables across each other' -AfterAlt 'The same racks with cables along the sides'
            }
        }
        New-UDTabs -Id 'media-tabs' -Tabs {
            New-UDTab -Text 'Text' -Content { New-UDTypography -Style @{ margin = '16px' } -Text 'The next tab holds a gallery.' }
            New-UDTab -Text 'Gallery' -Content {
                New-UDGallery -Locale en-GB -Id 'tab-gallery' -Layout Rows -NoCard -Images {
                    foreach ($site in $sites) { New-UDGalleryImage -Image $site.Cut -Alt "Drawing of $($site.Name)" -Title $site.Name -Width $site.Width -Height 720 }
                }
            }
        }
    }
    New-UDPage -Name 'Gallery' -Url '/gallery' -Content {
        $pictures = {
            foreach ($site in $sites) { New-UDGalleryImage -Image $site.Cut -Alt "Drawing of $($site.Name)" -Title $site.Name -Text $site.Text -Width $site.Width -Height 720 -Value $site.Name }
        }
        New-UDTypography @heading -Text 'Which pictures do we have of each site?'
        foreach ($layout in 'Grid', 'Rows', 'Columns', 'Masonry') {
            $more = $layout -eq 'Columns' ? @{ Tools = 'Zoom', 'FullScreen', 'Counter', 'Thumbnails', 'Slideshow', 'Rotate', 'Download'; Loop = $true } : @{}
            New-UDTypography @sentence -Text @{ Grid = 'Grid: squares, cut to fit. Click a picture to see all of it.'; Rows = 'Rows: whole pictures in rows of about one height.'; Columns = 'Columns: whole pictures in columns of one height. In full size, they also run as a slideshow, turn and can be saved.'; Masonry = 'Masonry: whole pictures in columns.' }[$layout]
            New-UDGallery -Locale en-GB -Id "gallery-$layout" -Layout $layout -Images $pictures @more
        }
    }
    New-UDPage -Name 'Before and after' -Url '/compare' -Content {
        New-UDTypography @heading -Text 'What did the weekend change in the server room?'
        New-UDTypography @sentence -Text 'Drag the line, or press the arrow keys on it.'
        New-UDImageCompare -Locale en-GB -Id 'racks' @racks -BeforeLabel 'Friday' -AfterLabel 'Monday' -BeforeAlt 'Three racks with cables across each other' -AfterAlt 'The same racks with cables along the sides'
    }
    New-UDPage -Name 'Video' -Url '/video' -Content {
        New-UDTypography @heading -Text 'How does the server room look?'
        New-UDTypography @sentence -Text 'At the end of the film a script runs, which here shows a message.'
        New-UDVideo -Locale en-GB -Id 'tour' @film -Title 'A walk through the server room' -Text 'Eight seconds, no sound, with subtitles.' -ShowCaptions -OnEnd { Show-UDToast -Message 'Seen to the end.' }
    }
)
