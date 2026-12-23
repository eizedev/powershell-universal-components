# The types of the answers, for the checks of all pages. An answer comes from the reader's browser and can be
# anything, also a list where the form has a text field, and -match and -in let an empty list through.
# [string] makes one text of whatever came. An empty answer is $null.

function ConvertTo-AnswerText {
    <# .SYNOPSIS The answer as one text without spaces around it. #>
    [CmdletBinding()]
    param([AllowNull()][object]$Answer)
    $text = ([string]$Answer).Trim()
    $text ? $text : $null
}

function ConvertTo-AnswerNumber {
    <# .SYNOPSIS The answer as a whole number, or $null when it is none. #>
    [CmdletBinding()]
    param([AllowNull()][object]$Answer)
    $text = ConvertTo-AnswerText $Answer
    $null -eq $text ? $null : ($text -as [int])
}

function ConvertTo-AnswerDate {
    <# .SYNOPSIS The answer as a date. One that is no date stays a text, so that the check can refuse it. #>
    [CmdletBinding()]
    param([AllowNull()][object]$Answer)
    $text = ConvertTo-AnswerText $Answer
    $date = [datetime]::MinValue
    [datetime]::TryParseExact($text, 'yyyy-MM-dd', [cultureinfo]::InvariantCulture, 'None', [ref]$date) ? $date : $text
}
