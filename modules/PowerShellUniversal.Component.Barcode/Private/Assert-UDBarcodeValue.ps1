function Assert-UDBarcodeValue {
    <#
    .SYNOPSIS
        Refuses a content the type cannot hold, and what Get-UDBarcodeRule names as read as another text.
    .PARAMETER Command
        The public command, for the message.
    .PARAMETER Type
        The type of the code.
    .PARAMETER Value
        The content.
    .PARAMETER ErrorCorrection
        The error correction of a QR code. Without one: Low for a Micro QR code, else Medium.
    .EXAMPLE
        Assert-UDBarcodeValue -Command 'New-UDBarcode' -Type 'Code128' -Value 'INV-0042'
    .OUTPUTS
        None.
    #>
    [CmdletBinding()]
    [OutputType([void])]
    param([Parameter(Mandatory)][string]$Command, [Parameter(Mandatory)][string]$Type, [Parameter(Mandatory)][AllowEmptyString()][string]$Value, [string]$ErrorCorrection)

    $rule = Get-UDBarcodeRule -Type $Type
    # a type that takes the content, not one that refuses it too; none for a slip such as a space or a missing digit
    $other = if ($Value -cmatch '[^\x00-\x7F]') { $rule.Others ? $rule.Others : 'QRCode or DataMatrix' } elseif ($Value -cmatch '[^A-D0-9\s$/.+-]') { $rule.Ascii }
    $other = $other ? ". Use $other for other characters" : ''
    # said here and not by PowerShell, whose message comes in the server's language and does not name the command
    $problem = if (-not $Value) { 'cannot be empty' }
    elseif ($Value -match '[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]') { 'cannot hold half of a character (an unpaired surrogate)' }
    # longer than any type holds: do not look at each part of it
    elseif ($Value.Length -gt 7089) { 'cannot hold {0} characters' -f $Value.Length }
    elseif ($Value[0] -eq [char]0xFEFF) { 'cannot begin with a byte order mark (U+FEFF), which scanners leave out' }
    elseif ($rule.Gs1) { Get-UDBarcodeGs1Problem -Value $Value -Complete:$rule.Complete }
    elseif ($rule.Digits) {
        if ($Value -notmatch '^[0-9]+\z' -or $Value.Length -notin $rule.Digits) { 'takes {0} digits, or {1} with the check digit{2}' -f ($rule.Digits + $other) }
        elseif ($Value.Length -eq $rule.Digits[1] -and -not (Test-UDBarcodeCheckDigit $Value)) { 'has a wrong check digit. Leave the last digit out, and it is worked out' }
    }
    elseif ($rule.Pattern -and $Value -cnotmatch $rule.Pattern) { 'takes {0}{1}' -f $rule.Hint, $other }

    if (-not $problem -and $rule.Refused -and $Value -cmatch $rule.Refused) { $problem = 'cannot hold "{0}": {1}' -f $Matches[0], $rule.Reason }
    if (-not $problem -and $rule.Max -and $Value.Length -gt $rule.Max) { $problem = 'holds at most {0} characters, and this has {1}' -f $rule.Max, $Value.Length }
    if (-not $problem -and $rule.Limits) {
        $level = if ($rule.Limits.ContainsKey('')) { '' } elseif ($ErrorCorrection) { $ErrorCorrection } elseif ($Type -eq 'MicroQRCode') { 'Low' } else { 'Medium' }
        $kind = if ($Value -match '^[0-9]+\z') { 0 } elseif ($Value -cmatch '^[0-9A-Z $%*+./:-]+\z') { 1 } else { 2 }
        # beyond ASCII a mark names the character set (Components/draw.js); it takes the room of a few bytes
        $size = if ($Value -cmatch '[^\x00-\x7F]') { [System.Text.Encoding]::UTF8.GetByteCount($Value) + 4 } else { $Value.Length }
        $most = $rule.Limits[$level][$kind]
        if ($size -gt $most) { $problem = 'holds at most {0} {1}{2}, and this has {3}' -f $most, ('digits', 'characters', 'bytes')[$kind], $(if ($level) { " with the error correction $level" }), $size }
    }
    if ($problem) {
        # the problem can quote a part of the content too
        throw [System.ArgumentException]::new(('{0}: {1} {2}. -Value: "{3}"' -f $Command, $rule.Name, ($problem -replace '[<>]'), (ConvertTo-UDBarcodeMessageText $Value)))
    }
}
