function Get-UDBarcodeRule {
    <#
    .SYNOPSIS
        What each type of code can hold.
    .DESCRIPTION
        bwip-js draws some contents as a code that reads back as another text (Code 128 with an umlaut), so
        the contents are checked here, before the browser draws. The limits are what bwip-js 4.11.4 draws in
        its own defaults. Changing between kinds of characters takes room of its own, so the limits for bytes
        are below what the worst mix found by trying still held.
    .PARAMETER Type
        A type of New-UDBarcode.
    .EXAMPLE
        (Get-UDBarcodeRule -Type 'Ean13').Digits
    .OUTPUTS
        System.Collections.Hashtable with what applies of:
        Name: the type in a message. Pattern and Hint: the characters it takes. Ascii and Others: the types for
        ASCII characters it does not take, and for the rest. Digits: the allowed numbers of
        digits, the last one with the check digit. Max: the most characters. Limits: per error correction,
        the most digits, characters of the QR alphabet and bytes. Gs1: the content is GS1 element strings.
        Complete: with the identifiers they need beside them. Refused and Reason: what scanners read as another text.
    #>
    [CmdletBinding()]
    [OutputType([hashtable])]
    param([Parameter(Mandatory)][string]$Type)

    $qr = @{ Low = 7089, 4296, 2500; Medium = 5596, 3391, 1950; Quartile = 3993, 2420, 1400; High = 3057, 1852, 1050 }
    switch ($Type) {
        'QRCode' { @{ Name = 'A QR code'; Limits = $qr } }
        'MicroQRCode' {
            # its standard has no way to name a character set, so a scanner would guess
            @{ Name = 'A Micro QR code'; Pattern = '^[\x00-\x7F]+\z'; Hint = 'only ASCII characters, such as A-Z, 0-9 and punctuation'; Others = 'QRCode'; Limits = @{ Low = 35, 21, 14; Medium = 30, 18, 12; Quartile = 21, 13, 8 } }
        }
        'DataMatrix' { @{ Name = 'A DataMatrix code'; Limits = @{ '' = 3116, 1500, 900 } } }
        'Aztec' { @{ Name = 'An Aztec code'; Limits = @{ '' = 3800, 1850, 1700 } } }
        'Pdf417' { @{ Name = 'A PDF417 code'; Limits = @{ '' = 2000, 800, 650 } } }
        'Code128' { @{ Name = 'Code 128'; Pattern = '^[\x00-\x7F]+\z'; Hint = 'only ASCII characters, such as letters without accents, 0-9 and punctuation'; Max = 500 } }
        # a sign before a letter, such as "+V", is allowed: scanners with the full ASCII set switched on read a small v,
        # the others what stands there. docs/barcode/types.md says so
        'Code39' { @{ Name = 'Code 39'; Pattern = '^[0-9A-Z $%+./-]+\z'; Hint = 'only capital letters A-Z, 0-9, space and - . $ / + %'; Ascii = 'Code128'; Max = 500 } }
        'Codabar' { @{ Name = 'Codabar'; Pattern = '^[A-D][0-9$:/.+-]{2,}[A-D]\z'; Hint = 'at least two digits or signs - $ : / . +, between a start and a stop letter from A to D, such as A1234B'; Ascii = 'Code128'; Max = 500 } }
        # an odd number of digits would get a leading zero, and the scanner would read it too
        'Interleaved2of5' { @{ Name = 'Interleaved 2 of 5'; Pattern = '^([0-9]{2})+\z'; Hint = 'only digits, and an even number of them. Put a 0 in front yourself when the scanner may read it'; Ascii = 'Code128'; Max = 500 } }
        'Ean13' { @{ Name = 'EAN-13'; Digits = 12, 13; Ascii = 'Code128' } }
        'Ean8' { @{ Name = 'EAN-8'; Digits = 7, 8; Ascii = 'Code128' } }
        'UpcA' { @{ Name = 'UPC-A'; Digits = 11, 12; Ascii = 'Code128' } }
        'Itf14' { @{ Name = 'ITF-14'; Digits = 13, 14; Ascii = 'Code128' } }
        'Gs1Code128' { @{ Name = 'GS1-128'; Gs1 = $true; Max = 500 } }
        'Gs1DataMatrix' { @{ Name = 'GS1 DataMatrix'; Gs1 = $true; Complete = $true; Limits = @{ '' = 900, 900, 900 } } }
        # bwip-js doubles the sign for the QR alphabet, also where the code does not use it
        'Gs1QRCode' { @{ Name = 'A GS1 QR code'; Gs1 = $true; Complete = $true; Refused = '%'; Reason = 'scanners would read it twice. Use Gs1DataMatrix'; Limits = $qr } }
    }
}
