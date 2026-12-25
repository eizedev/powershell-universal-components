# Quick start: four key figures and a carousel, no files or API needed. Deploy as an app's script.
New-UDApp -Title 'Media' -Content {
    New-UDNumberGroup -Content {
        New-UDNumber -Value 128 -Label 'Servers' -Change 5 -ChangeText 'since yesterday'
        New-UDNumber -Value 0.9997 -Label 'Availability' -Format 'percent:2' -Change -0.0002 -ChangeFormat 'percent:2'
        New-UDNumber -Value 3 -Label 'Open incidents' -Change -2 -LowerIsBetter
        New-UDNumber -Value 1649267441664 -Label 'Backups' -Format 'bytes'
    }
    New-UDCarousel -Type Cards -Label 'Sites' -Slides {
        foreach ($site in 'Berlin', 'Hamburg', 'Paris', 'Oslo') {
            New-UDCarouselSlide -Title $site -Text "The servers and contacts of $site." -Value $site
        }
    } -OnClick {
        Show-UDToast -Message "You chose $($EventData.value)."
    }
}
