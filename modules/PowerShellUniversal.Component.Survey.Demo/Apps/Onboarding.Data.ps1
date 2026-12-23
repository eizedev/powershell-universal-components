# The page "Onboarding": from the rows of a table to fields, and the checks of the answers by these fields.

function ConvertTo-FormField {
    <#
    .SYNOPSIS
        Turns the rows of a CSV file or a SQL query into fields with the types New-UDSurveyField takes.
    .DESCRIPTION
        A cell without a value is left out. "" makes one empty text of an empty CSV cell and of the NULL of
        a database, which PowerShell counts as true.
    #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][object[]]$Rows)
    foreach ($row in $Rows) {
        $field = [ordered]@{}
        foreach ($name in 'Step', 'Name', 'Label', 'Type', 'Required', 'VisibleIf', 'Pattern', 'PatternMessage', 'HelperText', 'SameLine') {
            if ("$($row.$name)") { $field[$name] = $name -in 'Required', 'SameLine' ? "$($row.$name)" -eq 'true' : "$($row.$name)" }
        }
        if ("$($row.Options)") { $field.Options = "$($row.Options)" -split '\|' }
        [pscustomobject]$field
    }
}

function Get-ConditionalField {
    <#
    .SYNOPSIS
        The names of the fields with a condition that apply to these answers.
    .DESCRIPTION
        The conditions in the rows run only in the browser, so they have to be repeated on the server.
    #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][object]$Answers)
    if ([string]$Answers.contract -eq 'External') { 'company', 'until' }
    if ([string]$Answers.place -in 'Home', 'Both') { 'monitors' }
    if ([string]$Answers.admin -eq 'True') { 'reason' }
}

function Test-FormAnswer {
    <# .SYNOPSIS Per field that applies: its Name, its Value as text or as a list of texts, and the Problem with it, if any. #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][object[]]$Field, [Parameter(Mandatory)][object]$Answers)
    $shown = Get-ConditionalField $Answers
    foreach ($one in $Field) {
        if ($one.VisibleIf -and $one.Name -notin $shown) { continue }
        $answer = $Answers.($one.Name)
        $several = $one.Type -in 'MultiSelect', 'Checkbox'
        # each answer as one text, without empty ones
        $given = @(foreach ($part in $answer) { if ("$part".Trim()) { "$part".Trim() } })
        $text = $given -join ' '
        $problem = if ($answer -is [System.Collections.IList] -and $answer.Count -and -not $several) { "$($one.Label) takes one answer." }
        elseif (-not $given) { if ($one.Required) { "$($one.Label) is missing." } }
        elseif ($one.Options -and @(foreach ($part in $given) { $part -notin $one.Options }) -contains $true) { 'Choose from the list.' }
        elseif ($one.Type -eq 'Date' -and ($text -notmatch '^\d{4}-\d{2}-\d{2}$' -or -not ($text -as [datetime]))) { 'Enter a date.' }
        elseif ($one.Type -eq 'Switch' -and $text -notin 'True', 'False') { 'Switch it on or off.' }
        elseif ($one.Type -in 'Number', 'Slider' -and $null -eq ($text -as [double])) { 'Enter a number.' }
        elseif ($one.Pattern -and $text -notmatch $one.Pattern) { $one.PatternMessage }
        [pscustomobject]@{ Name = $one.Name; Value = $several ? $given : $text; Problem = $problem }
    }
}
