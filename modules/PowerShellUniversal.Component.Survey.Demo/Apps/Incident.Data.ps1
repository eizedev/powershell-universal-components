# The definition of the page "Incident review", its list of services, and the checks that compare with both.

$incidentForm = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'incident-form.json') -Raw
$services = 'Customer portal', 'File service', 'Mail', 'Remote access', 'Webshop'

function ConvertTo-IncidentReview {
    <# .SYNOPSIS Gives each answer of the review the type it must have, as ConvertTo-ServerRequest in Server.Data.ps1. #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][object]$Answers)
    [pscustomobject]@{
        service    = [string]$Answers.service
        severity   = [string]$Answers.severity -as [int]
        customers  = ([string]$Answers.customers).Trim()
        timeline   = @(foreach ($entry in $Answers.timeline) {
                if ($entry) { [pscustomobject]@{ time = [string]$entry.time; event = ([string]$entry.event).Trim(); source = [string]$entry.source } }
            })
        prevention = @(foreach ($choice in $Answers.prevention) { [string]$choice })
        action     = ([string]$Answers.action).Trim()
    }
}

function Get-ReviewError {
    <# .SYNOPSIS What is wrong with the review. #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][object]$Review)
    # what the definition offers
    $questions = ($incidentForm | ConvertFrom-Json).pages.elements
    $preventions = ($questions | Where-Object name -EQ 'prevention').choices
    $sources = (($questions | Where-Object name -EQ 'timeline').columns | Where-Object name -EQ 'source').choices
    if ($Review.service -notin $services) { New-UDSurveyError -Field service -Message 'Choose a service from the list.' }
    if ($Review.severity -notin 1..5) { New-UDSurveyError -Field severity -Message 'Choose 1 to 5.' }
    # the definition asks this only for a severe incident: its condition has to be repeated on the server
    if ($Review.severity -ge 4 -and -not $Review.customers) { New-UDSurveyError -Field customers -Message 'Say which customers noticed it.' }
    $wrong = foreach ($entry in $Review.timeline) {
        if ($entry.time -notmatch '^([01][0-9]|2[0-3]):[0-5][0-9]$' -or -not $entry.event -or ($entry.source -and $entry.source -notin $sources)) { $entry }
    }
    if ($Review.timeline.Count -notin 1..10 -or $wrong) { New-UDSurveyError -Field timeline -Message 'Enter 1 to 10 events, each with its time and what happened.' }
    if (@(foreach ($choice in $Review.prevention) { $choice -notin $preventions }) -contains $true) { New-UDSurveyError -Field prevention -Message 'Rank only the choices of the list.' }
    if (-not $Review.action) { New-UDSurveyError -Field action -Message 'Say what you change.' }
}
