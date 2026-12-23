# What the checks of all pages share. An answer comes from the reader's browser and can be anything, also a list
# where the form has a text field. So a check takes three steps: Get-KindError refuses what is not of the field's
# kind, ConvertTo-Answer... gives each answer its type, and then the page compares the values.
# No answer is $null, also for an empty list, which -match and -in would let through.

function Get-AnswerProblem {
    <#
    .SYNOPSIS
        Why the answer is not of the kind the field asks for, or nothing. No answer is fine for every kind.
    .DESCRIPTION
        The kind is One for a single text, number or date, Switch, or List for several choices. For a table or a
        repeating group it is a hashtable with the kind of each field in a row.
    #>
    [CmdletBinding()]
    param([AllowNull()][object]$Answer, [object]$Kind = 'One')
    if ($null -eq $Answer) { return }
    $isList = $Answer -is [System.Collections.IList]

    if ($Kind -is [System.Collections.IDictionary]) {
        if (-not $isList) { return 'This field takes a list of entries.' }
        foreach ($row in $Answer) {
            if ($null -eq $row -or $row -is [string] -or $row -is [ValueType] -or $row -is [System.Collections.IList]) { return 'Fill in each entry.' }
            foreach ($name in $Kind.Keys) {
                $problem = Get-AnswerProblem -Answer $row.$name -Kind $Kind[$name]
                if ($problem) { return $problem }
            }
        }
        return
    }

    if ($Kind -eq 'List') {
        if (-not $isList) { return 'This field takes a list of choices.' }
        $seen = @()
        foreach ($entry in $Answer) {
            $text = ConvertTo-AnswerText $entry
            if (-not $text -or $text -cin $seen -or (Get-AnswerProblem -Answer $entry)) { return 'Choose each entry once, from the list.' }
            $seen += $text
        }
        return
    }

    if ($isList -and $Answer.Count -eq 0) { return }
    if ($Answer -isnot [string] -and $Answer -isnot [ValueType]) { return 'This field takes one answer.' }
    if ($Kind -eq 'Switch' -and (ConvertTo-AnswerText $Answer) -notin $null, 'true', 'false') { return 'Switch it on or off.' }
}

function Get-KindError {
    <# .SYNOPSIS An error for each answer that is not of its kind. -Kind names every field of the form with its kind. #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][object]$Answers, [Parameter(Mandatory)][System.Collections.IDictionary]$Kind)
    foreach ($name in $Kind.Keys) {
        $problem = Get-AnswerProblem -Answer $Answers.$name -Kind $Kind[$name]
        if ($problem) { New-UDSurveyError -Field $name -Message $problem }
    }
}

function ConvertTo-AnswerText {
    <# .SYNOPSIS The answer as one text without spaces around it. #>
    [CmdletBinding()]
    param([AllowNull()][object]$Answer)
    $text = ([string]$Answer).Trim()
    $text ? $text : $null
}

function ConvertTo-AnswerNumber {
    <# .SYNOPSIS The answer as a whole number, or $null when it is none: 9.5 is refused, not rounded. #>
    [CmdletBinding()]
    param([AllowNull()][object]$Answer)
    $text = ConvertTo-AnswerText $Answer
    $text -match '^-?[0-9]+$' ? ($text -as [int]) : $null
}

function ConvertTo-AnswerDate {
    <# .SYNOPSIS The answer as a date. One that is no date stays a text, so that the check can refuse it. #>
    [CmdletBinding()]
    param([AllowNull()][object]$Answer)
    $text = ConvertTo-AnswerText $Answer
    $date = [datetime]::MinValue
    [datetime]::TryParseExact($text, 'yyyy-MM-dd', [cultureinfo]::InvariantCulture, 'None', [ref]$date) ? $date : $text
}
