#Requires -Version 7.4
# Pester tests for PowerShellUniversal.Component.Media outside PSU: PSU's [Endpoint] type is a stub.
# The browser side: tests/js/media*.test.js.
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseDeclaredVarsMoreThanAssignments', '', Justification = 'Pester shares them between blocks')]
param()

BeforeAll {
    . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
    $script:source = Join-Path $PSScriptRoot '..' '..' 'modules' 'PowerShellUniversal.Component.Media'
    $script:module = Import-Module (Join-Path $script:source 'PowerShellUniversal.Component.Media.psm1') -Force -PassThru
    & $script:module { $Script:AssetId = 'asset-under-test' }
}

Describe 'Every component' {
    It 'refuses a -Locale that is none, such as de_DE' {
        { New-UDNumber -Value 1 -Locale 'de_DE' } | Should -Throw
        (New-UDNumber -Value 1 -Locale 'de-DE').locale | Should -Be 'de-DE'
    }
    It '<Type> carries its type, asset and id, stands on a card, and leaves it out with -NoCard' -ForEach @(
        @{ Type = 'ud-carousel'; New = { param($More) New-UDCarousel -Id 'x' -Slides { } @More } }
        @{ Type = 'ud-gallery'; New = { param($More) New-UDGallery -Id 'x' -Images { } @More } }
        @{ Type = 'ud-image-compare'; New = { param($More) New-UDImageCompare -Id 'x' -Before '/a.png' -After '/b.png' @More } }
        @{ Type = 'ud-number'; New = { param($More) New-UDNumber -Id 'x' -Value 1 @More } }
        @{ Type = 'ud-media-video'; New = { param($More) New-UDVideo -Id 'x' -Source '/a.mp4' @More } }
    ) {
        $component = & $New @{}
        $component.type | Should -Be $Type
        $component.isPlugin | Should -BeTrue
        $component.assetId | Should -Be 'asset-under-test'
        $component.id | Should -Be 'x'
        $component.card | Should -BeTrue
        $styled = & $New @{ NoCard = $true; ClassName = 'mine'; Style = @{ margin = 0 } }
        $styled.card | Should -BeFalse
        $styled.className | Should -Be 'mine'
        $styled.style.margin | Should -Be 0
    }
    It '<Command> takes as -AllowedUrl only the beginning of a web address' -ForEach @(
        @{ Command = 'New-UDCarousel'; Values = @{ Slides = $null } }
        @{ Command = 'New-UDGallery'; Values = @{ Images = $null } }
        @{ Command = 'New-UDImageCompare'; Values = @{ Before = '/a.png'; After = '/b.png' } }
        @{ Command = 'New-UDVideo'; Values = @{ Source = '/a.mp4' } }
    ) {
        (& $Command @Values -AllowedUrl 'https://cdn.example.com/').allowedUrl -is [array] | Should -BeTrue
        # a list built from data may be empty, and is still a limit
        $none = & $Command @Values -AllowedUrl @()
        $none.ContainsKey('allowedUrl') | Should -BeTrue
        $none.allowedUrl.Count | Should -Be 0
        (& $Command @Values).ContainsKey('allowedUrl') | Should -BeFalse
        { & $Command @Values -AllowedUrl 'cdn.example.com' } | Should -Throw
    }
    It '<Command> -FullWidth stands without a card' -ForEach @(
        @{ Command = 'New-UDCarousel'; Values = @{ Slides = $null } }
        @{ Command = 'New-UDGallery'; Values = @{ Images = $null } }
        @{ Command = 'New-UDImageCompare'; Values = @{ Before = '/a.png'; After = '/b.png' } }
        @{ Command = 'New-UDVideo'; Values = @{ Source = '/a.mp4' } }
    ) {
        $wide = & $Command @Values -FullWidth
        $wide.fullWidth | Should -BeTrue
        $wide.card | Should -BeFalse
        (& $Command @Values).ContainsKey('fullWidth') | Should -BeFalse
    }
    It 'takes a bare number of a size as pixels, and leaves other sizes as they are' {
        (New-UDCarousel -Slides @() -Height 320).height | Should -Be '320px'
        (New-UDVideo '/a.mp4' -Height '50vh').height | Should -Be '50vh'
        (New-UDNumberGroup { } -MinimumWidth 160).minimumWidth | Should -Be '160px'
    }
    It 'gives each error an id of its own' -ForEach @(
        @{ Id = 'UDMedia.Parts'; Run = { New-UDCarousel -Slides { New-UDNumber 1 } } }
        @{ Id = 'UDMedia.Labels'; Run = { New-UDGallery -Images @() -Labels @{ nothing = 'x' } } }
        @{ Id = 'UDMedia.Captions'; Run = { New-UDVideo '/a.mp4' -Captions @{ source = '/de.vtt'; lang = 'de' } } }
    ) {
        $Run | Should -Throw -ErrorId $Id
    }
    It '<Command> knows the keys of labels.js that it uses, and refuses others' -ForEach @(
        @{ Command = 'New-UDCarousel'; Values = @{ Slides = $null }; Files = 'Carousel.jsx', 'Controls.jsx', 'Slide.jsx', 'useCarousel.js', 'carouselOptions.js' }
        @{ Command = 'New-UDGallery'; Values = @{ Images = $null }; Files = 'Gallery.jsx', 'Lightbox.jsx', 'lightboxOptions.js' }
    ) {
        $text = Get-Content -LiteralPath (Join-Path $script:source 'Components' 'labels.js') -Raw
        $all = [regex]::Matches([regex]::Match($text, '(?s)ENGLISH = Object\.freeze\(\{(.*?)\}\);').Groups[1].Value, '(?m)^\s+(\w+):').ForEach({ $_.Groups[1].Value })
        $code = ($Files | ForEach-Object { Get-Content -LiteralPath (Join-Path $script:source 'Components' $_) -Raw }) -join "`n"
        $used = [regex]::Matches($code, '\blabels\.(?!js\b)(\w+)').ForEach({ $_.Groups[1].Value }) | Sort-Object -Unique
        $used | Should -Not -BeNullOrEmpty
        $used | Where-Object { $_ -notin $all } | Should -BeNullOrEmpty
        foreach ($key in $used) { (& $Command @Values -Labels @{ $key = 'x' }).labels[$key] | Should -Be 'x' }
        { & $Command @Values -Labels @{ nxt = 'x' } } | Should -Throw "*no text 'nxt'*"
    }
}

Describe 'New-UDNumber' {
    It 'sends the value, its change and the format' {
        $number = New-UDNumber -Value 48250.5 -Label 'Costs' -Format 'currency:EUR' -Change -1200 -LowerIsBetter -Size Large
        $number.value | Should -Be 48250.5
        $number.change | Should -Be -1200
        $number.lowerIsBetter | Should -BeTrue
        $number.size | Should -Be 'large'
        $number.animate | Should -BeTrue
        (New-UDNumber 1 -NoAnimation).animate | Should -BeFalse
    }
    It 'refuses a format shared/js/formatters.js does not have' {
        $names = [regex]::Matches((Get-Content -LiteralPath (Join-Path $PSScriptRoot '..' '..' 'shared' 'js' 'formatters.js') -Raw), 'case "(\w+)":').ForEach({ $_.Groups[1].Value }) | Sort-Object
        $taken = [regex]::Match((& $script:module { $Script:FormatPattern }), '\((.+?)\)').Groups[1].Value -split '\|' | Sort-Object
        $taken | Should -Be $names
        foreach ($format in 'percent:2', 'currency:EUR', 'bytes', 'date') { (New-UDNumber 1 -Format $format).format | Should -Be $format }
        # an empty cell of a table
        { New-UDNumber 1 -Format '' -ChangeFormat $null } | Should -Not -Throw
        { New-UDNumber 1 -Format 'percnt:2' } | Should -Throw '*is no format*'
        { New-UDNumber 1 -Change 1 -ChangeFormat 'nonsense' } | Should -Throw '*is no format*'
    }
    It 'takes nothing, an empty cell of a table, and a negative change written as text' {
        (New-UDNumber -Value $null).value | Should -BeNullOrEmpty
        (New-UDNumber -Value ([DBNull]::Value)).value | Should -BeNullOrEmpty
        (New-UDNumber 1 -Change '-0.5').change | Should -Be -0.5
    }
    It 'registers -OnClick under its id' {
        $number = New-UDNumber 1 -Id 'n' -OnClick { 'clicked' }
        & $number.onClick.ScriptBlock | Should -Be 'clicked'
        (New-UDNumber 1).ContainsKey('onClick') | Should -BeFalse
    }
    It 'stands with others in a group' {
        $group = New-UDNumberGroup -MinimumWidth '160px' -Content { New-UDNumber 1; New-UDNumber 2 }
        $group.type | Should -Be 'ud-number-group'
        $group.children.value | Should -Be 1, 2
        $group.minimumWidth | Should -Be '160px'
    }
}

Describe 'New-UDCarousel' {
    It 'sends the slides, with components in them as a list' {
        $carousel = New-UDCarousel -Type Cards -Controls Over -Index 0 -AutoPlay -Slides {
            New-UDCarouselSlide -Image '/a.png' -Alt 'A' -Title 'One' -Value 7
            New-UDCarouselSlide -Content { New-UDNumber 1 }
        }
        $carousel.slides | Should -HaveCount 2
        $carousel.slides[0].value | Should -Be 7
        $carousel.slides[1].content | Should -HaveCount 1
        $carousel.carouselType | Should -Be 'cards'
        $carousel.controls | Should -Be 'over'
        $carousel.index | Should -Be 0
        $carousel.autoPlay | Should -Be 5
    }
    It 'keeps one slide a list, and takes none' {
        $one = New-UDCarousel -Slides { New-UDCarouselSlide -Title 'One' }
        $one.slides -is [array] | Should -BeTrue
        $none = New-UDCarousel -Slides @()
        $none.slides -is [array] | Should -BeTrue
        $none.slides.Count | Should -Be 0
    }
    It 'names the way out for another component between the slides' {
        { New-UDCarousel -Slides { New-UDNumber 1 } } | Should -Throw '*New-UDCarouselSlide -Content*'
    }
    It 'warns about a picture without -Alt, not about one that is said to decorate' {
        New-UDCarouselSlide -Image '/a.png' -WarningVariable missing -WarningAction SilentlyContinue | Out-Null
        $missing | Should -HaveCount 1
        New-UDCarouselSlide -Image '/a.png' -Alt '' -WarningVariable none -WarningAction SilentlyContinue | Out-Null
        $none | Should -HaveCount 0
    }
}

Describe 'New-UDGallery, New-UDImageCompare and New-UDVideo' {
    It 'warns about a parameter that does nothing with the others, and only then' {
        $cases = @(
            { New-UDCarousel -Slides @() -Interval 6 }, '-Interval does nothing without -AutoPlay'
            { New-UDCarousel -Slides @() -NoPauseButton }, '-NoPauseButton does nothing without -AutoPlay'
            { New-UDCarousel -Slides @() -ShowClickHint }, '-ShowClickHint does nothing without -OnClick'
            { New-UDCarousel -Slides @() -Type Cards -Effect Fade }, '-Effect does nothing with -Type Cards'
            { New-UDGallery -Images @() -Interval 6 }, '-Interval does nothing without Slideshow in -Tools'
            { New-UDGallery -Images @() -NoLightbox -Tools Zoom }, '-Tools does nothing with -NoLightbox'
            { New-UDImageCompare -Before '/a.jpg' -After '/b.jpg' -MoveOnHover -HandleOnly }, '-HandleOnly does nothing with -MoveOnHover'
            { New-UDCarousel -Slides @() -Type Stack -Controls Over }, '-Controls does nothing with -Type Stack*'
            { New-UDVideo -Source '/a.mp4' -ShowCaptions }, '-ShowCaptions does nothing without -Captions'
            { New-UDNumber -Value 1 -NoAnimation -Direction Up }, '-Direction does nothing with -NoAnimation'
        )
        for ($i = 0; $i -lt $cases.Count; $i += 2) {
            $null = & $cases[$i] 3>&1 | Tee-Object -Variable output
            @($output | Where-Object { $_ -is [System.Management.Automation.WarningRecord] }).Message | Should -BeLike "*$($cases[$i + 1])*"
        }
        $quiet = & { New-UDCarousel -Slides @() -AutoPlay -Interval 6 -Effect Fade; New-UDGallery -Images @() -Tools Slideshow -Interval 6; New-UDCarousel -Slides @() -NoPauseButton:$false } 3>&1
        $quiet | Where-Object { $_ -is [System.Management.Automation.WarningRecord] } | Should -BeNullOrEmpty
        $quiet[0].autoPlay | Should -Be 6
        $quiet[2].ContainsKey('autoPlay') | Should -BeFalse
        $quiet[1].interval | Should -Be 6
    }
    It 'New-UDGallery sends the tools of the full size, also one or none' {
        (New-UDGallery -Images @()).tools | Should -Be 'zoom', 'fullscreen', 'counter', 'thumbnails'
        (New-UDGallery -Images @() -Tools Download).tools -is [array] | Should -BeTrue
        (New-UDGallery -Images @() -Tools @()).tools.Count | Should -Be 0
        { New-UDGallery -Images @() -Tools Share } | Should -Throw
    }
    It 'sends the pictures, their layout and whether a click enlarges them' {
        $gallery = New-UDGallery -Layout Rows -NoLightbox -Images { New-UDGalleryImage -Image '/a.png' -Alt 'A' -Width 4 -Height 3 }
        $gallery.images | Should -HaveCount 1
        $gallery.images[0].width | Should -Be 4
        $gallery.layout | Should -Be 'rows'
        $gallery.lightbox | Should -BeFalse
        { New-UDGallery -Images { New-UDCarouselSlide -Title 'x' } } | Should -Throw '*New-UDGalleryImage*'
    }
    It 'sends a position of 0 and the direction' {
        $compare = New-UDImageCompare -Before '/a.png' -After '/b.png' -Position 0 -Vertical
        $compare.position | Should -Be 0
        $compare.vertical | Should -BeTrue
    }
    It 'sends the subtitles as a list, names the player after the title, and registers its events' {
        $video = New-UDVideo -Source '/a.mp4' -Title 'Tour' -Captions @{ source = '/en.vtt'; language = 'en'; label = 'English' } -OnEnd { 'end' }
        $video.captions -is [array] | Should -BeTrue
        $video.label | Should -Be 'Tour'
        & $video.onEnd.ScriptBlock | Should -Be 'end'
        { New-UDVideo -Source '/a.mp4' -Captions @{ language = 'en' } } | Should -Throw '*needs a source*'
    }
}
