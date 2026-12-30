# What did the weekend change? Six sites as a carousel, key figures, before and after, a gallery and a film.
# The figures are made up. The reader's browser loads the pictures from the documentation site.
# For your own, change $media to a folder PSU publishes, or give each -Image its address.
#
# Modules to install from the PowerShell Gallery:
# - PowerShellUniversal.Component.Media
#
# How the parts work together:
# - Turn the carousel: -OnChange gets the index of the picture, and Set-UDElement counts the key figures to their new values.
# - The film ends: -OnEnd counts the views up by one.

$media = 'https://powershell-universal-components.eize.dev/assets/media'
$sites = @(
    @{ Name = 'Rome'; Text = 'The smallest server room.'; Servers = 9; Availability = 0.9999; Power = 2100; Change = -90; Incidents = 0; Less = -1; Width = 960 }
    @{ Name = 'Paris'; Text = 'The branch in the west.'; Servers = 19; Availability = 0.9987; Power = 7350; Change = 240; Incidents = 6; Less = 2; Width = 720 }
    @{ Name = 'Berlin'; Text = 'The main data centre.'; Servers = 42; Availability = 0.9991; Power = 18400; Change = -1200; Incidents = 4; Less = -2; Width = 1280 }
    @{ Name = 'Oslo'; Text = 'Cooled with air from outside.'; Servers = 23; Availability = 0.9998; Power = 6100; Change = -2900; Incidents = 1; Less = -3; Width = 960 }
    @{ Name = 'Madrid'; Text = 'New since this autumn.'; Servers = 87; Availability = 0.9995; Power = 9800; Change = -650; Incidents = 2; Less = -1; Width = 1280 }
    @{ Name = 'Hamburg'; Text = 'Backups and the archive.'; Servers = 56; Availability = 0.9979; Power = 11200; Change = 310; Incidents = 3; Less = 1; Width = 720 }
)
$heading = @{ Variant = 'h5'; Style = @{ margin = '56px 8px 12px'; fontWeight = 600 } }

New-UDApp -Title 'After the move' -Pages @(
    New-UDPage -Name 'After the move' -Url '/start' -DefaultHomePage -Content {
        New-UDElement -Tag div -Attributes @{ style = @{ padding = '8px 40px 80px' } } -Content {
            New-UDTypography -Variant h5 -Text 'Which site moved this weekend?' -Style @{ margin = '16px 8px 12px'; fontWeight = 600 }
            New-UDCarousel -Id 'sites' -Label 'Sites' -Type Coverflow -Index 2 -FullWidth `
                -Height '400px' -Locale en-GB -Slides {
                foreach ($site in $sites) {
                    New-UDCarouselSlide -Image "$media/$($site.Name.ToLower()).svg" -Alt "Drawing of $($site.Name)" `
                        -Title $site.Name -Text $site.Text -Value $site.Name
                }
            } -OnChange {
                $site = $sites[$EventData.index]
                Set-UDElement -Id 'servers' -Properties @{ value = $site.Servers; label = "Servers in $($site.Name)" }
                Set-UDElement -Id 'available' -Properties @{ value = $site.Availability }
                Set-UDElement -Id 'power' -Properties @{ value = $site.Power; change = $site.Change }
                Set-UDElement -Id 'incidents' -Properties @{ value = $site.Incidents; change = $site.Less }
            }
            New-UDNumberGroup -Id 'figures' -Style @{ marginTop = '16px' } -Content {
                New-UDNumber -Id 'servers' -Value 42 -Label 'Servers in Berlin' -Locale en-GB -Icon (New-UDIcon -Icon Server) -Text 'all running'
                New-UDNumber -Id 'available' -Value 0.9991 -Format 'percent:2' -Label 'Availability' -Locale en-GB `
                    -Icon (New-UDIcon -Icon Heartbeat) -Text 'this month'
                New-UDNumber -Id 'power' -Value 18400 -Format 'currency:EUR' -Label 'Power' -Change -1200 -LowerIsBetter `
                    -ChangeText 'since last month' -Locale en-GB -Icon (New-UDIcon -Icon Bolt)
                New-UDNumber -Id 'incidents' -Value 4 -Label 'Open incidents' -Change -2 -LowerIsBetter -ChangeText 'since Friday' -Locale en-GB `
                    -Icon (New-UDIcon -Icon Bell)
            }
            New-UDTypography @heading -Text 'What did the weekend change?'
            New-UDElement -Tag div -Id 'compareSection' -Content {
                New-UDImageCompare -Id 'racks' -Before "$media/rack-before.svg" -After "$media/rack-after.svg" -BeforeLabel 'Friday' `
                    -AfterLabel 'Monday' -BeforeAlt 'Three racks with cables across each other' `
                    -AfterAlt 'The same racks with cables along the sides' -Height '620px' -Locale en-GB
            }
            New-UDTypography @heading -Text 'What does it look like there?'
            New-UDElement -Tag div -Id 'gallerySection' -Content {
                New-UDGallery -Id 'pictures' -Layout Rows -Loop -Interval 2 `
                    -Tools Zoom, FullScreen, Counter, Thumbnails, Slideshow, Rotate, Download -Locale en-GB -Images {
                    foreach ($site in $sites) {
                        New-UDGalleryImage -Image "$media/$($site.Name.ToLower()).svg" -Alt "Drawing of $($site.Name)" `
                            -Title $site.Name -Text $site.Text -Width $site.Width -Height 720
                    }
                    New-UDGalleryImage -Image "$media/rack-before.svg" -Alt 'Three racks with cables across each other' -Title 'The racks on Friday' `
                        -Text 'Nobody dared to touch a cable.' -Width 2560 -Height 1440
                    New-UDGalleryImage -Image "$media/rack-after.svg" -Alt 'Three tidy racks' -Title 'The racks on Monday' `
                        -Text 'Every cable has its place.' -Width 2560 -Height 1440
                }
            }
            New-UDTypography @heading -Text 'Can I walk through it?'
            New-UDElement -Tag div -Id 'videoSection' -Content {
                New-UDVideo -Id 'walk' -Source "$media/tour.mp4" -Poster "$media/tour.jpg" -Title 'A walk through the server room' `
                    -Text 'Eight seconds, with subtitles.' -Height '560px' -ShowCaptions -Locale en-GB `
                    -Captions @{ source = "$media/tour.en.vtt"; language = 'en'; label = 'English' },
                    @{ source = "$media/tour.de.vtt"; language = 'de'; label = 'Deutsch' } `
                    -OnEnd { Set-UDElement -Id 'views' -Properties @{ value = 1248; change = 1 } }
            }
            New-UDElement -Tag div -Attributes @{ style = @{ marginTop = '16px'; maxWidth = '340px' } } -Content {
                New-UDNumber -Id 'views' -Value 1247 -Label 'Views of this walk' -Text 'this week' -Locale en-GB -Icon (New-UDIcon -Icon Eye)
            }
        }
    }
)
