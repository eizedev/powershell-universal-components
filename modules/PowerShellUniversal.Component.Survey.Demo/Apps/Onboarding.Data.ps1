# The page "Onboarding": from the rows of a table to fields, and the checks of the answers by these fields.

. (Join-Path $PSScriptRoot 'Answers.ps1')

function ConvertTo-FormField {
    <#
    .SYNOPSIS
        Turns the rows of a CSV file or a SQL query into fields with the types New-UDSurveyField takes.
    .DESCRIPTION
        One row is one field. Its columns are Step, Name, Label, Type, Options (separated by |), Required,
        When, Pattern, PatternMessage, HelperText and SameLine. Its type is Text, Multiline, Date, Switch,
        Select, Radio, ButtonGroup or MultiSelect.

        When is the condition: contract=External or place=Home|Both, with the name of an earlier row that
        offers one choice or is a switch (admin=true). The form and Test-FormAnswer both follow it, and both
        compare texts: 3.1 is not 3.10.

        A row with anything else stops the page, here or in New-UDSurveyField. Without that, the form would
        show a field whose answer nobody checks. An empty cell and the NULL of a database count as not given.
    #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][object[]]$Rows)
    $columns = 'Step', 'Name', 'Label', 'Type', 'Options', 'Required', 'When', 'Pattern', 'PatternMessage', 'HelperText', 'SameLine'
    $types = 'Text', 'Multiline', 'Date', 'Switch', 'Select', 'Radio', 'ButtonGroup', 'MultiSelect'
    $earlier = @{}
    # through the pipeline: the rows of a DataTable are one collection, which foreach would take as one row
    foreach ($row in $Rows | ForEach-Object { $_ }) {
        $given = $row -is [System.Data.DataRow] ? $row.Table.Columns.ColumnName : $row.PSObject.Properties.Name
        $unknown = $given | Where-Object { $_ -notin $columns }
        if ($unknown) { throw "This form does not know the column $($unknown -join ', ')." }
        $field = [ordered]@{}
        foreach ($column in $columns) {
            $cell = "$($row.$column)".Trim()
            if ($cell) { $field[$column] = $cell }
        }
        if (-not $field.Step -or -not $field.Name -or $earlier.Contains($field.Name)) { throw "Each row needs a Step and a Name of its own: '$($field.Name)'." }
        $field.Label ??= $field.Name
        if ($field.Type -notin $types) { throw "$($field.Name): the type $($field.Type) is none of $($types -join ', ')." }
        foreach ($column in 'Required', 'SameLine') {
            if (-not $field.Contains($column)) { continue }
            if ($field.$column -notin 'true', 'false') { throw "$($field.Name): $column is true, false or empty." }
            $field.$column = $field.$column -eq 'true'
        }
        if ($field.Options) {
            $field.Options = @($field.Options -split '\|' | ForEach-Object Trim | Where-Object { $_ } | Select-Object -Unique)
            # only whole numbers: the answer is a number too. A code such as 007 stays a text
            if (-not ($field.Options -notmatch '^(0|[1-9][0-9]{0,8})$')) { $field.Options = [int[]]$field.Options }
        }
        if ($field.When) {
            $field.When = ConvertTo-FieldCondition -Row $field -Earlier $earlier
            $field.VisibleIf = $field.When.Expression
        }
        $earlier[$field.Name] = $field
        [pscustomobject]$field
    }
}

function ConvertTo-FieldCondition {
    <# .SYNOPSIS Reads the cell When: the earlier field, the values that show this one, and the Expression for the browser. #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][System.Collections.IDictionary]$Row, [Parameter(Mandatory)][System.Collections.IDictionary]$Earlier)
    $name, $values = $Row.When -split '=', 2 | ForEach-Object Trim
    $other = $Earlier[$name]
    $offered = switch ($other.Type) {
        'Switch' { 'true', 'false' }
        # as texts: compared with a number, 01 would be 1
        { $_ -in 'Select', 'Radio', 'ButtonGroup' } { $other.Options | ForEach-Object { "$_" } }
    }
    $wanted = @($values -split '\|' | ForEach-Object Trim)
    # a quote would end the text in the expression
    if (@($wanted | Where-Object { $_ -cnotin $offered -or $_ -match "['\\]" }).Count) {
        throw "$($Row.Name): the condition '$($Row.When)' has to be like contract=External or place=Home|Both, with an earlier choice or switch and its values."
    }
    # substring from 0 is the whole answer as a text: {name} alone would take 3.1 and 3.10 for the same number
    $expression = $other.Type -eq 'Switch' ? "{$($other.Name)} anyof [$($wanted -join ', ')]" : "substring({$($other.Name)}, 0) anyof ['$($wanted -join "', '")']"
    # a field that depends on a hidden one is hidden too
    if ($other.VisibleIf) { $expression = "$($other.VisibleIf) and $expression" }
    [pscustomobject]@{ Name = $other.Name; Values = $wanted; Expression = $expression }
}

function Test-FormAnswer {
    <#
    .SYNOPSIS
        Per field that applies: its Name, its Value and the Problem with it, if any.
    .DESCRIPTION
        A switch is true or false, a date a date, a choice the option of the row, and an empty answer $null.
        The conditions run in the browser, so they are repeated here.
    #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][object[]]$Field, [Parameter(Mandatory)][object]$Answers)
    $values = @{}
    foreach ($one in $Field) {
        if ($one.When -and "$($values[$one.When.Name])" -notin $one.When.Values) { continue }
        $answer = $Answers.($one.Name)
        $value = $problem = $null
        $wrong = Get-AnswerProblem -Answer $answer -Kind (@{ MultiSelect = 'List'; Switch = 'Switch' }[$one.Type] ?? 'One')
        if ($wrong) {
            $problem = $wrong
        } elseif ($one.Type -eq 'MultiSelect') {
            $given = @($answer | ForEach-Object { ConvertTo-AnswerText $_ })
            $value = $given ? @($one.Options | Where-Object { "$_" -cin $given }) : $null
            if ($given.Count -ne @($value | Where-Object { $null -ne $_ }).Count) { $problem = 'Choose from the list.' }
        } elseif ($one.Type -eq 'Switch') {
            $value = (ConvertTo-AnswerText $answer) -eq 'true'
            if ($one.Required -and -not $value) { $problem = "Switch on: $($one.Label)." }
        } elseif ($one.Type -eq 'Date') {
            $value = ConvertTo-AnswerDate $answer
            if ($value -is [string]) { $problem = 'Enter a date.' }
        } elseif ($one.Options) {
            $text = ConvertTo-AnswerText $answer
            $value = $one.Options | Where-Object { "$_" -ceq $text }
            if ($text -and $null -eq $value) { $problem = 'Choose from the list.' }
        } else {
            $value = ConvertTo-AnswerText $answer
            # ECMAScript: \d and \w mean the same as in the browser. \s does not: there it is also a non-breaking space
            if ($value -and $one.Pattern -and -not [regex]::IsMatch($value, $one.Pattern, 'ECMAScript')) { $problem = $one.PatternMessage ? $one.PatternMessage : "$($one.Label) has the wrong form." }
        }
        if (-not $problem -and $one.Required -and $null -eq $value) { $problem = "$($one.Label) is missing." }
        $values[$one.Name] = $value
        [pscustomobject]@{ Name = $one.Name; Value = $value; Problem = $problem }
    }
}
