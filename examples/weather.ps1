# How warm is Europe? The daily weather of 14 cities on six continents from 2023 to 2025, in a pivot report that starts empty.
# The server loads the data from GitHub when the app starts. Without internet access, download
# data/weather.csv and read it with Get-Content -Raw instead.
#
# Modules to install from the PowerShell Gallery:
# - PowerShellUniversal.Component.Pivot
#
# What to try:
# - Drag Continent to the rows, Date to the columns and the mean temperature to the values.
# - Open the menu of Continent, and filter to Europe. Then drag Country below it.
# - Click a number to see its rows. Save the view: it stays in your browser (-TemplateStore Browser).
# - $fields says how each field is added up and shown, so that readers need not set it.

$address = 'https://raw.githubusercontent.com/eizedev/powershell-universal-components/HEAD/examples/data/weather.csv'
$csv = Invoke-RestMethod -Uri $address
$mean = "Mean $([char]0x00B0)C"
$inv = [cultureinfo]::InvariantCulture
$weather = foreach ($row in $csv | ConvertFrom-Csv) {
    [pscustomobject]@{
        City = $row.City; Country = $row.Country; Continent = $row.Continent
        Date = [datetime]::ParseExact($row.Date, 'yyyy-MM-dd', $inv); Season = $row.Season
        $mean = $row.Mean ? [double]::Parse($row.Mean, $inv) : $null
        'Rain day' = $row.RainDay ? [int]$row.RainDay : $null
        'Sunshine h' = $row.Sunshine ? [double]::Parse($row.Sunshine, $inv) : $null
    }
}
$fields = @{
    $mean = @{ Agg = 'average'; Format = 'number:1' }; 'Sunshine h' = @{ Agg = 'average'; Format = 'number:1' }; 'Rain day' = @{ Agg = 'sum' }
    Season = @{ Order = @('Spring', 'Summer', 'Autumn', 'Winter') }
}
New-UDApp -Title 'How warm is Europe?' -Pages @(
    New-UDPage -Name 'How warm is Europe?' -Url '/weather' -DefaultHomePage -Content {
        New-UDPivotReport -Id 'weather' -Data $weather -FieldDefaults $fields -FieldList Open -TemplateStore Browser -Height 750px
        # the licence of the data asks for these lines
        New-UDTypography -Variant caption -Content {
            'Weather data by '; New-UDLink -Text 'Open-Meteo.com' -Url 'https://open-meteo.com/'
            ', '; New-UDLink -Text 'CC BY 4.0' -Url 'https://creativecommons.org/licenses/by/4.0/'
            ', changed. Contains modified Copernicus Climate Change Service information 2026 and ECMWF IFS data. '
            'Neither the European Commission nor ECMWF is responsible for any use that may be made of the Copernicus information or data it contains. '
            'ERA5: doi:10.24381/cds.adbb2d47, ERA5-Land: doi:10.24381/cds.e2161bac.'
        }
    }
)
