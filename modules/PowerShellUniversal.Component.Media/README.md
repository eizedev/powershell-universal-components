# PowerShellUniversal.Component.Media

Pictures, films and key figures for PowerShell Universal apps: numbers that roll to their value, carousels, picture
galleries, before-and-after comparisons and a video player. Each is one command. It stands on PSU's own card, follows the
app's light and dark theme and fits narrow windows, without a style around it.

```powershell
New-UDNumberGroup -Content {
    New-UDNumber -Value 128 -Label 'Servers' -Change 5 -ChangeText 'since yesterday'
    New-UDNumber -Value 0.9997 -Label 'Availability' -Format 'percent:2'
}
New-UDCarousel -Label 'Sites' -Slides {
    New-UDCarouselSlide -Image '/assets/berlin.jpg' -Alt 'The data center in Berlin' -Title 'Berlin'
    New-UDCarouselSlide -Content { New-UDTypography -Text 'Backups run every night at two.' }
}
```

| Command | Built on |
| --- | --- |
| `New-UDNumber`, `New-UDNumberGroup` | [NumberFlow](https://number-flow.barvian.me/) |
| `New-UDCarousel`, `New-UDCarouselSlide` | [Swiper](https://swiperjs.com/) |
| `New-UDGallery`, `New-UDGalleryImage` | [React Photo Album](https://react-photo-album.com/), [Yet Another React Lightbox](https://yet-another-react-lightbox.com/) |
| `New-UDImageCompare` | [React Compare Slider](https://github.com/nerdyman/react-compare-slider) |
| `New-UDVideo` | [Video.js](https://videojs.org/) |

Supported and tested versions: [Compatibility](https://powershell-universal-components.eize.dev/compatibility/).

**Documentation: [powershell-universal-components.eize.dev](https://powershell-universal-components.eize.dev/media/)** -
live examples, events, themes and the parameter reference.

## Install

```powershell
Install-PSResource -Name PowerShellUniversal.Component.Media
```

Without the Gallery, copy the built module folder into `Modules/PowerShellUniversal.Component.Media/<version>/`
of your PSU repository. Then use the commands in any app. To update, see
[Update](https://powershell-universal-components.eize.dev/getting-started/#update).

## Security notes

The reader's browser loads pictures and videos from the addresses you give, from any server. Script addresses are never
loaded. When the addresses come from data that others write, limit the servers with `-AllowedUrl`: see
[Where pictures may come from](https://powershell-universal-components.eize.dev/media/pictures/#where-pictures-may-come-from).

## License

MIT. Includes Swiper, NumberFlow, React Photo Album, Yet Another React Lightbox and React Compare Slider (MIT), Video.js
(Apache-2.0) and PSU's universal-dashboard helper (ISC); their licence texts are in `THIRD-PARTY-NOTICES.txt` of the built
module.
