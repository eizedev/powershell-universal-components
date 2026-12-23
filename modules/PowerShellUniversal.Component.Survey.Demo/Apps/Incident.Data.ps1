# The definition of the page "Incident review", its list of services, and the checks that compare with both.

. (Join-Path $PSScriptRoot 'Answers.ps1')

$incidentForm = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'incident-form.json') -Raw
$services = 'Customer portal', 'File service', 'Mail', 'Remote access', 'Webshop'

# The kind of answer each question takes, and in a table each column. A new question of the definition needs a
# line here, one in ConvertTo-IncidentReview and, for what it demands, one in Get-ReviewError. A new rule for a
# known question, such as isRequired, needs its check there too: the browser keeps it, a changed answer does not.
$reviewKinds = [ordered]@{
    service = 'One'; severity = 'One'; customers = 'One'
    timeline = @{ time = 'One'; event = 'One'; source = 'One' }
    prevention = 'List'; action = 'One'
}

function Get-FormQuestion {
    <# .SYNOPSIS The questions among these elements, also those inside a panel. A text or a picture takes no answer. #>
    [CmdletBinding()]
    param([AllowNull()][object[]]$Element)
    foreach ($entry in $Element) {
        if ($entry.type -eq 'panel') { Get-FormQuestion $entry.elements }
        elseif ($entry.type -notin 'html', 'image') { $entry }
    }
}

function Get-UnknownQuestion {
    <# .SYNOPSIS The questions and table columns of the definition that $reviewKinds does not name. #>
    [CmdletBinding()]
    param()
    # a function, as its variables must not replace those of the page: $column is the page's layout
    foreach ($name in $questions.Keys) {
        if (-not $reviewKinds.Contains($name)) { $name; continue }
        foreach ($column in $questions[$name].columns.name) {
            if ($column -notin $reviewKinds[$name].Keys) { "$name.$column" }
        }
    }
}

#region What the definition offers and limits
$questions = @{}
foreach ($element in Get-FormQuestion ($incidentForm | ConvertFrom-Json).pages.elements) { $questions[$element.name] = $element }
# the form would show a question that the checks do not know, and its answer would be lost without a word
$unknown = @(Get-UnknownQuestion)
if ($unknown) { throw "incident-form.json: the checks do not know the question $($unknown -join ', '). Add it to `$reviewKinds, ConvertTo-IncidentReview and Get-ReviewError in Incident.Data.ps1." }
# a choice is a value, or an object with value and text. As texts, like the answers: compared with a number, 01 would be 1
$sources = [string[]](($questions.timeline.columns | Where-Object name -EQ 'source').choices | ForEach-Object { $_.value ?? $_ })
$preventions = [string[]]($questions.prevention.choices | ForEach-Object { $_.value ?? $_ })
# its condition runs in the browser and has to be repeated on the server: from this severity on it asks for the customers
if ($questions.customers.visibleIf -notmatch '^\{severity\} >= ([0-9])$') { throw "incident-form.json: the checks cannot read the condition of customers, '$($questions.customers.visibleIf)'." }
$severe = [int]$Matches[1]
$highest = $questions.severity.rateMax
$fewest, $most = $questions.timeline.minRowCount, $questions.timeline.maxRowCount
if ($null -in $highest, $fewest, $most) { throw 'incident-form.json: the checks need rateMax of severity, and minRowCount and maxRowCount of timeline.' }
#endregion

function Get-ReviewKindError {
    <# .SYNOPSIS Which answers are not of the kind their question asks for. #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][object]$Answers)
    Get-KindError -Answers $Answers -Kind $reviewKinds
}

function ConvertTo-IncidentReview {
    <# .SYNOPSIS Gives each answer of the review the type it must have, after Get-ReviewKindError, as ConvertTo-ServerRequest in Server.Data.ps1. #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][object]$Answers)
    $severity = ConvertTo-AnswerNumber $Answers.severity
    $prevention = @(foreach ($choice in $Answers.prevention) { ConvertTo-AnswerText $choice })
    [pscustomobject]@{
        service    = ConvertTo-AnswerText $Answers.service
        severity   = $severity
        customers  = $severity -ge $severe ? (ConvertTo-AnswerText $Answers.customers) : $null
        timeline   = @(foreach ($entry in $Answers.timeline) {
                [pscustomobject]@{ time = ConvertTo-AnswerText $entry.time; event = ConvertTo-AnswerText $entry.event; source = ConvertTo-AnswerText $entry.source }
            })
        prevention = $prevention.Count ? $prevention : $null
        action     = ConvertTo-AnswerText $Answers.action
    }
}

function Get-ReviewError {
    <# .SYNOPSIS What is wrong with the review. #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][object]$Review)
    if ($Review.service -cnotin $services) { New-UDSurveyError -Field service -Message 'Choose a service from the list.' }
    if ($Review.severity -notin 1..$highest) { New-UDSurveyError -Field severity -Message "Choose 1 to $highest." }
    if ($Review.severity -ge $severe -and -not $Review.customers) { New-UDSurveyError -Field customers -Message 'Say which customers noticed it.' }
    $wrong = foreach ($entry in $Review.timeline) {
        if ($entry.time -notmatch '^([01][0-9]|2[0-3]):[0-5][0-9]$' -or -not $entry.event -or ($entry.source -and $entry.source -cnotin $sources)) { $entry }
    }
    if ($Review.timeline.Count -notin $fewest..$most -or $wrong) { New-UDSurveyError -Field timeline -Message "Enter $fewest to $most events, each with its time and what happened." }
    if (@($Review.prevention | Where-Object { $_ -cnotin $preventions })) { New-UDSurveyError -Field prevention -Message 'Rank only the choices of the list.' }
    if (-not $Review.action) { New-UDSurveyError -Field action -Message 'Say what you change.' }
}
