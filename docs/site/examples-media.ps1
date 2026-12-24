<#
    Examples of the media pages (docs/media/), in the format of examples.ps1: Build-Site.ps1 runs each block with
    the real commands of the media module. The pictures and the film are drawings of docs/assets/media/.
#>

@(
    #region Numbers
    @{ Section = 'Numbers'; Title = 'How are the servers doing today?'; Text = 'The numbers roll to their value when they come into view. Click one.'; Code = {
            $servers = @(
                [pscustomobject]@{ Name = 'web01'; Site = 'Berlin' }
                [pscustomobject]@{ Name = 'db01'; Site = 'Hamburg' }
            )
            New-UDNumberGroup -Content {
                New-UDNumber -Value 128 -Label 'Servers' -Change 5 -ChangeText 'since yesterday' -OnClick { Show-UDModal -Content { New-UDTable -Data $servers } }
                New-UDNumber -Value 0.9997 -Label 'Availability' -Format 'percent:2' -Text 'this month'
                New-UDNumber -Value 3 -Label 'Open incidents' -Change -2 -LowerIsBetter -ChangeText 'since yesterday'
                New-UDNumber -Value 1649267441664 -Label 'Backups' -Format 'bytes' -Text 'last night'
            }
        }
    }
    @{ Section = 'Numbers'; Title = 'What did the servers cost in December?'; Text = 'Falling costs are good news, so -LowerIsBetter colours the change green.'; Code = {
            New-UDNumber -Value 48250.5 -Label 'Costs in December' -Format 'currency:EUR' -Size Large -Change -1200 -LowerIsBetter -ChangeText 'since November' -Locale 'de-DE'
        }
    }
    #endregion
    #region Carousel
    @{ Section = 'Carousel'; Title = 'What do our sites look like?'; Text = 'Go on with the arrows, the dots, the arrow keys or your finger.'; Code = {
            New-UDCarousel -Label 'Sites' -Loop -AutoPlay -Interval 6 -Slides {
                New-UDCarouselSlide -Image '/assets/media/berlin.svg' -Alt 'Drawing of Berlin' -Title 'Berlin' -Text 'The main data center.' -Href '/sites/berlin' -LinkText 'Open the site'
                New-UDCarouselSlide -Image '/assets/media/hamburg.svg' -Alt 'Drawing of Hamburg' -Title 'Hamburg' -Text 'Backups and the archive.' -Href '/sites/hamburg' -LinkText 'Open the site'
                New-UDCarouselSlide -Image '/assets/media/oslo.svg' -Alt 'Drawing of Oslo' -Title 'Oslo' -Text 'Cooled with air from outside.' -Href '/sites/oslo' -LinkText 'Open the site'
            }
        }
    }
    @{ Section = 'Carousel'; Title = 'How many servers does each site have?'; Text = 'Each slide holds PSU components, here a number. Click a slide.'; Code = {
            $sites = [ordered]@{ Berlin = 42; Hamburg = 28; Paris = 19; Oslo = 23; Rome = 9; Madrid = 7 }
            New-UDCarousel -Type Cards -Label 'Servers per site' -Slides {
                foreach ($site in $sites.Keys) {
                    New-UDCarouselSlide -Value $site -Content { New-UDNumber -Value $sites[$site] -Label $site -Text 'servers' -NoCard }
                }
            } -OnClick {
                Show-UDToast -Message "You chose $($EventData.value)."
            }
        }
    }
    @{ Section = 'Carousel'; Title = 'Which site comes next?'; Text = 'Click a picture at the side to bring it to the front.'; Code = {
            New-UDCarousel -Type Coverflow -Label 'Sites' -Index 2 -Slides {
                foreach ($site in 'Berlin', 'Hamburg', 'Paris', 'Oslo', 'Rome') {
                    New-UDCarouselSlide -Image "/assets/media/$($site.ToLower()).svg" -Alt "Drawing of $site" -Title $site
                }
            }
        }
    }
    @{ Section = 'Carousel'; Title = 'What has changed this week?'; Text = 'Drag the top card away.'; Code = {
            New-UDCarousel -Type Stack -Label 'News' -Slides {
                New-UDCarouselSlide -Title 'New backup window' -Text 'Backups now start at 22:00.'
                New-UDCarouselSlide -Title 'Madrid is online' -Text 'Seven servers in a new room.'
                New-UDCarouselSlide -Title 'Patch day on Tuesday' -Text 'Ring 0 starts at 20:00.'
            }
        }
    }
    @{ Section = 'Carousel'; Title = 'Where is the picture I look for?'; Text = 'Click a small picture to see it large.'; Code = {
            New-UDCarousel -Type Thumbnails -Label 'Sites' -Slides {
                foreach ($site in 'Berlin', 'Hamburg', 'Paris', 'Oslo', 'Rome', 'Madrid') {
                    New-UDCarouselSlide -Image "/assets/media/$($site.ToLower()).svg" -Alt "Drawing of $site" -Title $site
                }
            }
        }
    }
    @{ Section = 'Carousel'; Title = 'Which effect suits a start page?'; Text = 'Go on: one picture fades into the next.'; Code = {
            New-UDCarousel -Effect Fade -Duration 900 -Controls Over -Label 'News' -Slides {
                New-UDCarouselSlide -Image '/assets/media/oslo.svg' -Alt 'Drawing of Oslo' -Title 'Oslo is live' -Text 'The new site is cooled with air from outside.'
                New-UDCarouselSlide -Image '/assets/media/madrid.svg' -Alt 'Drawing of Madrid' -Title 'Madrid gets its own backup' -Text 'From January, its files stay in the building.'
            }
        }
    }
    #endregion
    #region Pictures
    @{ Section = 'Pictures'; Title = 'Which pictures do we have of each site?'; Text = 'Click a picture to see it in full size. Go on with the arrow keys.'; Code = {
            New-UDGallery -Images {
                foreach ($site in 'Berlin', 'Hamburg', 'Paris', 'Oslo', 'Rome', 'Madrid') {
                    New-UDGalleryImage -Image "/assets/media/$($site.ToLower()).svg" -Alt "Drawing of $site" -Title $site -Text 'Seen from the south.'
                }
            }
        }
    }
    @{ Section = 'Pictures'; Title = 'How do whole pictures stand side by side?'; Text = 'With -Layout Rows nothing is cut off.'; Code = {
            New-UDGallery -Layout Rows -Images {
                foreach ($site in 'Berlin', 'Hamburg', 'Paris', 'Oslo') {
                    New-UDGalleryImage -Image "/assets/media/$($site.ToLower()).svg" -Alt "Drawing of $site" -Width 1280 -Height 720
                }
            }
        }
    }
    @{ Section = 'Pictures'; Title = 'What did the weekend change in the server room?'; Text = 'Drag the line, or press the arrow keys on it.'; Code = {
            $racks = @{
                Before = '/assets/media/rack-before.svg'; BeforeLabel = 'Friday'; BeforeAlt = 'Three racks with cables across each other'
                After  = '/assets/media/rack-after.svg'; AfterLabel = 'Monday'; AfterAlt = 'The same racks with cables along the sides'
            }
            New-UDImageCompare @racks
        }
    }
    #endregion
    #region Video
    @{ Section = 'Video'; Title = 'What is in the server room?'; Text = 'The film has subtitles in two languages, and no sound.'; Code = {
            $subtitles = @(
                @{ source = '/assets/media/tour.en.vtt'; language = 'en'; label = 'English' }
                @{ source = '/assets/media/tour.de.vtt'; language = 'de'; label = 'Deutsch' }
            )
            New-UDVideo -Source '/assets/media/tour.mp4' -Poster '/assets/media/tour.jpg' -Title 'A walk through the server room' -Captions $subtitles -ShowCaptions -OnEnd {
                Show-UDToast -Message 'Seen to the end.'
            }
        }
    }
    #endregion
    #region Themes
    @{ Section = 'Themes'; Title = 'How do key figures take my colours?'; Text = 'Here for one group, with -Style.'; Code = {
            $look = @{ '--psu-media-good' = '#00838f'; '--psu-media-radius' = '0px'; '--psu-media-font-size-number' = '40px' }
            New-UDNumberGroup -Content {
                New-UDNumber -Value 128 -Label 'Servers' -Change 5 -Style $look
                New-UDNumber -Value 42 -Label 'Racks' -Change 2 -Style $look
            }
        }
    }
    #endregion
)
