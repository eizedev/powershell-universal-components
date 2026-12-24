@{
    RootModule        = 'PowerShellUniversal.Component.Media.psm1'
    ModuleVersion     = '0.1.0'
    GUID              = '4f32f8c2-a38e-4ff9-9e03-4a717ae3ff29'
    Author            = 'eizedev'
    CompanyName       = 'eizedev'
    Copyright         = '(c) 2026 eizedev. MIT License.'
    Description       = 'Carousels, galleries, videos and key figures for PowerShell Universal apps (docs: https://powershell-universal-components.eize.dev/media/): slides of pictures or PSU components, pictures in full size, before and after, a video player, and numbers that roll to their value.'
    # PSU 2026 runs apps in PowerShell 7 (integrated SDK or an external pwsh environment)
    PowerShellVersion = '7.4'
    FunctionsToExport = @('New-UDCarousel', 'New-UDCarouselSlide', 'New-UDGallery', 'New-UDGalleryImage', 'New-UDImageCompare', 'New-UDNumber', 'New-UDNumberGroup', 'New-UDVideo')
    CmdletsToExport   = @()
    VariablesToExport = @()
    AliasesToExport   = @()
    PrivateData       = @{
        PSData = @{
            # "PowerShellUniversal" lists the module in PSU's admin console and the Devolutions gallery
            Tags         = @('PowerShellUniversal', 'UniversalDashboard', 'PSU', 'Carousel', 'Slider', 'Gallery', 'Lightbox', 'Video', 'KPI', 'Statistic', 'Media', 'Dashboard')
            LicenseUri   = 'https://github.com/eizedev/powershell-universal-components/blob/main/LICENSE'
            ProjectUri   = 'https://powershell-universal-components.eize.dev/media/'
            ReleaseNotes = 'https://github.com/eizedev/powershell-universal-components/blob/main/modules/PowerShellUniversal.Component.Media/CHANGELOG.md'
        }
    }
}
