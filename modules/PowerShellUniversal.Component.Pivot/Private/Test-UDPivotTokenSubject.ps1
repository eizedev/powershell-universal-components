function Test-UDPivotTokenSubject {
    <#
    .SYNOPSIS
        Whether pivotkit-server takes a text as the person (sub) of another issuer's token.
    .DESCRIPTION
        The server's rule (auth.js EXTERNAL_SUBJECT and subjectOf): 1 to 256 UTF-16 code units, no
        whitespace and no control, format, surrogate, private-use or unassigned character. JavaScript's
        /u flag reads code points, so a character outside the Basic Multilingual Plane (an emoji, CJK
        extension B) is one character there: this function walks the text by code point too, so
        such a name passes and a lone surrogate does not. The categories come from .NET's Unicode
        tables, which can be a version apart from Node's for newly assigned characters.
    .PARAMETER Subject
        The user name, already in Unicode NFC.
    .EXAMPLE
        Test-UDPivotTokenSubject -Subject 'ada@example.com'
    .OUTPUTS
        System.Boolean
    #>
    [CmdletBinding()]
    [OutputType([bool])]
    param([Parameter(Mandatory)][AllowEmptyString()][string]$Subject)
    if ($Subject.Length -lt 1 -or $Subject.Length -gt $Script:TokenSubjectMaxLength) { return $false }
    $refused = @('Control', 'Format', 'Surrogate', 'PrivateUse', 'OtherNotAssigned')
    $index = 0
    while ($index -lt $Subject.Length) {
        # a lone surrogate is refused; a pair is one code point
        if ([char]::IsHighSurrogate($Subject[$index]) -and -not [char]::IsSurrogatePair($Subject, $index)) { return $false }
        if ([char]::IsLowSurrogate($Subject[$index])) { return $false }
        $codePoint = [char]::ConvertToUtf32($Subject, $index)
        $category = [string][System.Globalization.CharUnicodeInfo]::GetUnicodeCategory([int]$codePoint)
        if ([System.Text.Rune]::IsWhiteSpace([System.Text.Rune]::new($codePoint)) -or $category -in $refused) { return $false }
        $index += if ($codePoint -gt 0xffff) { 2 } else { 1 }
    }
    $true
}
