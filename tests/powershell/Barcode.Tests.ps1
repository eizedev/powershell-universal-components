#Requires -Version 7.4
# Pester tests for PowerShellUniversal.Component.Barcode outside PSU: PSU's [Endpoint] type and Set-UDElement are
# replaced by stubs. What the browser draws from the same contents: tests/js/barcode.test.js.

BeforeDiscovery {
    $values = Get-Content -LiteralPath (Join-Path $PSScriptRoot '..' 'js' 'barcode-values.json') -Raw | ConvertFrom-Json -AsHashtable
    $contentOf = { param($Entry) if ($Entry -is [string]) { $Entry } elseif ($Entry.content) { $Entry.content } else { $Entry.repeat * $Entry.times } }
    $script:types = foreach ($type in $values.Keys | Where-Object { $_ -ne 'why' }) {
        @{ Type = $type; Accept = @($values[$type].accept | ForEach-Object { & $contentOf $_ }); Refuse = @($values[$type].refuse | ForEach-Object { & $contentOf $_ }) }
    }
}

BeforeAll {
    . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
    $script:folder = Join-Path $PSScriptRoot '..' '..' 'modules' 'PowerShellUniversal.Component.Barcode'
    $script:module = Import-Module (Join-Path $script:folder 'PowerShellUniversal.Component.Barcode.psm1') -Force -PassThru
    & $script:module { $Script:AssetId = 'asset-under-test' }
    $script:sent = $sent = @{}
    Set-Item -Path 'function:global:Set-UDElement' -Value { param($Id, $Properties) $sent.Id = $Id; $sent.Properties = $Properties }.GetNewClosure()
}

AfterAll {
    Remove-Item -Path 'function:global:Set-UDElement'
}

Describe 'The content' {
    It '<Type>: takes what it can hold' -ForEach $script:types {
        foreach ($value in $Accept) { (New-UDBarcode -Type $Type -Value $value).value | Should -BeExactly $value }
    }
    It '<Type>: refuses what it cannot hold or would show as another text' -ForEach $script:types {
        foreach ($value in $Refuse) { { New-UDBarcode -Type $Type -Value $value } | Should -Throw 'New-UDBarcode: *-Value: "*' -Because $value.Substring(0, [math]::Min(40, $value.Length)) }
    }
    It 'says what is wrong and what to do' -ForEach @(
        @{ Type = 'Code128'; Value = "M$([char]0xFC)ller"; Message = '*only ASCII characters*Use QRCode or DataMatrix*' }
        @{ Type = 'Code39'; Value = "M$([char]0xFC)"; Message = '*Use QRCode or DataMatrix for other characters*' }
        @{ Type = 'Code39'; Value = 'ab'; Message = '*Use Code128 for other characters*' }
        @{ Type = 'Ean13'; Value = "M$([char]0xFC)"; Message = '*Use QRCode or DataMatrix for other characters*' }
        @{ Type = 'Ean13'; Value = 'INV-0042'; Message = '*Use Code128 for other characters*' }
        @{ Type = 'Ean13'; Value = '4006'; Message = '*13 with the check digit. -Value*' }
        @{ Type = 'Ean13'; Value = '400638133393 1'; Message = '*13 with the check digit. -Value*' }
        @{ Type = 'Codabar'; Value = 'A12345'; Message = '*such as A1234B. -Value*' }
        @{ Type = 'Codabar'; Value = 'INV1'; Message = '*Use Code128 for other characters*' }
        @{ Type = 'Interleaved2of5'; Value = 'XY'; Message = '*Use Code128 for other characters*' }
        @{ Type = 'MicroQRCode'; Value = "M$([char]0xFC)"; Message = '*Use QRCode for other characters*' }
        @{ Type = 'Ean13'; Value = '4006381333932'; Message = '*wrong check digit*Leave the last digit out*' }
        @{ Type = 'Interleaved2of5'; Value = '123'; Message = '*even number*' }
        @{ Type = 'Gs1DataMatrix'; Value = '(10)LOT42'; Message = '*needs (01) or (02)*beside (10)*' }
        @{ Type = 'Gs1Code128'; Value = '(17)271301'; Message = '*(17)*no date*' }
        @{ Type = 'QRCode'; Value = 'x' * 3000; Message = '*at most 1950 bytes with the error correction Medium, and this has 3000*' }
    ) {
        { New-UDBarcode -Type $Type -Value $Value } | Should -Throw $Message
    }
    It 'refuses half of a character and an empty content' {
        { New-UDBarcode -Value ('a' + [char]0xD83D) } | Should -Throw '*half of a character*'
        { New-UDBarcode -Value '' } | Should -Throw 'New-UDBarcode: A QR code cannot be empty*'
        { New-UDBarcode -Type Ean13 -Value $null } | Should -Throw 'New-UDBarcode: EAN-13 cannot be empty*'
        { Set-UDBarcode -Id 'a' -Type Code128 -Value '' } | Should -Throw 'Set-UDBarcode: Code 128 cannot be empty*'
    }
    It 'holds less with more error correction' {
        New-UDBarcode ('a' * 2500) -ErrorCorrection Low | Should -Not -BeNullOrEmpty
        { New-UDBarcode ('a' * 1051) -ErrorCorrection High } | Should -Throw '*1050*'
        { New-UDBarcode ('a' * 1051) -Logo '/logo.png' } | Should -Throw '*1050*'
    }
    It 'has no angle brackets in the error, which an app may show as HTML' {
        { New-UDBarcode -Type Ean13 -Value '<img src=x>' } | Should -Throw '*-Value: "img src=x"'
        # the reason quotes a part of a GS1 content
        $message = try { New-UDBarcode -Type Gs1Code128 -Value '(4300)<b>%' } catch { $_.Exception.Message }
        $message | Should -Match 'b%'
        $message | Should -Not -Match '[<>]'
        { New-UDBarcode -Type ('<b>' * 40) -Value 'a' } | Should -Throw 'New-UDBarcode: *the type "bbbbbbbbbbbbb..."*'
    }
    It 'refuses a very long GS1 content without looking at its parts' {
        (Measure-Command { { New-UDBarcode -Type Gs1Code128 -Value ('(10)A' * 200000) } | Should -Throw '*cannot hold 1000000 characters*' }).TotalSeconds | Should -BeLessThan 1
    }
    It 'shows only the beginning of a long content in the error' {
        $message = try { New-UDBarcode ('a' * 3000) } catch { $_.Exception.Message }
        $message.Length | Should -BeLessThan 250
    }
}

Describe 'New-UDBarcode' {
    It 'is a QR code that readers can save, without any other parameter' {
        $code = New-UDBarcode 'https://example.com' -Id x
        $code.type | Should -Be 'ud-barcode'
        $code.assetId | Should -Be 'asset-under-test'
        $code.codeType | Should -Be 'QRCode'
        $code.errorCorrection | Should -Be 'Medium'
        $code.export | Should -Be 'png', 'svg'
        $code.Keys | Sort-Object | Should -Be ('assetId', 'codeType', 'errorCorrection', 'export', 'id', 'isPlugin', 'noCard', 'noFullscreen', 'noText', 'type', 'value')
    }
    It 'takes the type in any case, and names all types when it does not know one' {
        (New-UDBarcode -Type code128 -Value 'a').codeType | Should -BeExactly 'Code128'
        { New-UDBarcode -Type MaxiCode -Value 'a' } | Should -Throw 'New-UDBarcode: this module does not draw the type "MaxiCode". Choose one of these: QRCode, *Gs1QRCode.*'
    }
    It 'suggests the types it knows' {
        $suggested = (Get-Command New-UDBarcode).Parameters['Type'].Attributes.Where({ $_ -is [ArgumentCompletions] })[0]
        $offered = ([System.Management.Automation.CommandCompletion]::CompleteInput('New-UDBarcode -Type ', 20, $null)).CompletionMatches.CompletionText
        $suggested | Should -Not -BeNullOrEmpty
        foreach ($type in $offered) { & $script:module { param($Type) Get-UDBarcodeType -Command c -Type $Type } $type | Should -BeExactly $type }
        $offered | Should -HaveCount 16
    }
    It 'exports what -Export names, and nothing with -NoExport' {
        (New-UDBarcode 'a' -Export Svg).export | Should -Be 'svg'
        , (New-UDBarcode 'a' -NoExport).export | Should -BeOfType [array]
        (New-UDBarcode 'a' -NoExport).export | Should -BeNullOrEmpty
        { New-UDBarcode 'a' -Export Png -NoExport } | Should -Throw
    }
    It 'raises the error correction for a logo, and refuses a logo that could not be read' {
        (New-UDBarcode 'a' -Logo '/logo.png').errorCorrection | Should -Be 'High'
        { New-UDBarcode 'a' -Logo '/logo.png' -ErrorCorrection Low } | Should -Throw '*needs the error correction High*'
        { New-UDBarcode 'a' -Logo '/logo.png' -Type DataMatrix } | Should -Throw '*only for the types QRCode and Gs1QRCode*'
    }
    It 'hands the error correction on in the spelling the browser looks up' {
        (New-UDBarcode 'a' -ErrorCorrection high).errorCorrection | Should -BeExactly 'High'
        Set-UDBarcode -Id x -Type QRCode -Value 'a' -ErrorCorrection low
        $script:sent.Properties.errorCorrection | Should -BeExactly 'Low'
    }
    It 'refuses an error correction the type does not have' {
        { New-UDBarcode 'a' -Type Code128 -ErrorCorrection Low } | Should -Throw '*only for QR codes*'
        { New-UDBarcode 'a' -Type MicroQRCode -ErrorCorrection High } | Should -Throw '*no error correction High*'
        (New-UDBarcode 'a' -Type MicroQRCode).errorCorrection | Should -Be 'Low'
        (New-UDBarcode 'a' -Type DataMatrix).ContainsKey('errorCorrection') | Should -BeFalse
    }
    It 'hands -Options on unchanged' {
        $options = @{ height = 8; textxalign = 'left' }
        (New-UDBarcode 'A' -Type Code39 -Options $options).options | Should -Be $options
        (New-UDBarcode 'A' -Type DataMatrix -Options @{ eclevel = 'x' }).options.eclevel | Should -Be 'x'
    }
    It 'refuses <Name> in -Options and names <Use>' -ForEach @(
        @{ Name = 'bcid'; Use = '-Type' }, @{ Name = 'Text'; Use = '-Value' }, @{ Name = 'includetext'; Use = '-NoText' }, @{ Name = 'barcolor'; Use = '-Color' }
        @{ Name = 'backgroundcolor'; Use = '-BackgroundColor' }, @{ Name = 'scale'; Use = '-Width' }, @{ Name = 'eclevel'; Use = '-ErrorCorrection' }
        @{ Name = 'parse'; Use = 'not possible' }, @{ Name = 'parsefnc'; Use = 'not possible' }, @{ Name = 'binarytext'; Use = 'not possible' }
    ) {
        { New-UDBarcode 'a' -Options @{ $Name = 1 } } | Should -Throw "*$Use*"
    }
    It 'refuses an option that makes the code hold more than -Value' {
        { New-UDBarcode 'A' -Type Code39 -Options @{ includecheck = $true } } | Should -Throw '*check character*'
        { New-UDBarcode '25' -Type Aztec -Options @{ format = 'rune' } } | Should -Throw '*rune*'
        # Set-UDBarcode can change the type, and the options stay
        { New-UDBarcode '25' -Type DataMatrix -Options @{ format = 'rune' } } | Should -Throw '*rune*'
        { New-UDBarcode 'a' -Type Aztec -Options @{ readerinit = $true } } | Should -Throw '*their own settings*'
        { New-UDBarcode 'a' -Type Pdf417 -Options @{ ccc = $true } } | Should -Throw '*not possible*'
        (New-UDBarcode '25' -Type Aztec -Options @{ format = 'full' }).options.format | Should -Be 'full'
        { New-UDBarcode 'a' -Options @{ raw = $true } } | Should -Throw '*not possible*'
        { New-UDBarcode 'a' -Options @{ dontlint = $true } } | Should -Throw '*not possible*'
    }
    It 'takes only web addresses in -AllowedUrl' {
        { New-UDBarcode 'a' -AllowedUrl 'javascript:alert(1)' } | Should -Throw
        (New-UDBarcode 'a' -AllowedUrl 'https://cdn.example.com/').allowedUrl | Should -Be 'https://cdn.example.com/'
    }
    It 'registers -OnClick under an id of its own' {
        (New-UDBarcode 'a' -Id x -OnClick { 'clicked' }).onClick | Should -Not -BeNullOrEmpty
    }
}

Describe 'Set-UDBarcode' {
    It 'sends the new content' {
        Set-UDBarcode -Id x -Type code128 -Value 'INV-0043'
        $script:sent.Id | Should -Be 'x'
        $script:sent.Properties.value | Should -Be 'INV-0043'
        $script:sent.Properties.codeType | Should -BeExactly 'Code128'
        $script:sent.Properties.ContainsKey('errorCorrection') | Should -BeFalse
    }
    It 'needs the type, so a barcode does not turn into a QR code unnoticed' {
        (Get-Command Set-UDBarcode).Parameters['Type'].Attributes.Where({ $_ -is [Parameter] }).Mandatory | Should -BeTrue
    }
    It 'takes a longer content with the error correction the code has' {
        Set-UDBarcode -Id x -Type QRCode -Value ('a' * 1951) -ErrorCorrection Low
        $script:sent.Properties.errorCorrection | Should -Be 'Low'
    }
    It 'sends the label and the file name only when they are named, also an empty one' {
        Set-UDBarcode -Id x -Type QRCode -Value 'a'
        $script:sent.Properties.Keys | Should -Not -Contain 'label'
        $script:sent.Properties.Keys | Should -Not -Contain 'exportFileName'
        Set-UDBarcode -Id x -Type QRCode -Value 'a' -Label '' -ExportFileName 'asset-4712'
        $script:sent.Properties.label | Should -BeExactly ''
        $script:sent.Properties.exportFileName | Should -Be 'asset-4712'
    }
    It 'checks the content and sends nothing when it does not fit' {
        $script:sent.Clear()
        { Set-UDBarcode -Id x -Type Code128 -Value "M$([char]0xFC)ller" } | Should -Throw 'Set-UDBarcode: *'
        { Set-UDBarcode -Id x -Type MicroQRCode -Value 'a' -ErrorCorrection High } | Should -Throw 'Set-UDBarcode: *no error correction High*'
        { Set-UDBarcode -Id x -Type Code128 -Value 'a' -ErrorCorrection High } | Should -Throw 'Set-UDBarcode: *only for QR codes*'
        # which error correction the code has is not known here, so the highest has to hold it
        { Set-UDBarcode -Id x -Type QRCode -Value ('a' * 1051) } | Should -Throw '*1050*'
        { Set-UDBarcode -Id x -Type MicroQRCode -Value ('a' * 9) } | Should -Throw '*Quartile*'
        $script:sent.Count | Should -Be 0
    }
}
