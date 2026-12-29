# The page "Incident review" of the showcase app: a SurveyJS definition from a JSON file.

# the definition, the list of services and the checks; the page and -OnFinish load this file, see Showcase.ps1
$incidentData = Join-Path $PSScriptRoot 'Incident.Data.ps1'

New-UDPage -Name 'Incident review' -Url '/incident' -Content {
    # read when the page opens: a changed text or choice needs no restart of the app. A question that the checks
    # do not know stops the page
    . $incidentData
    New-UDElement -Tag div -Attributes $column.Clone() -Content {
        New-UDTypography -Variant h5 -Text 'Review an incident'
        New-UDElement -Tag p -Attributes $question.Clone() -Content {
            New-UDElement -Tag strong -Content { 'Can a form come from a JSON file?' }
            ' The file is a SurveyJS definition, see Code of this example below the form. It can use question types that have no command, such as a rating, a table and a ranking. The list of services comes from PowerShell.'
        }
        New-UDSurvey -Locale en-GB -Id 'incident' -FinishText 'Save review' -Definition $incidentForm -LoadOptions @{ service = { $services } } -OnFinish {
            $ErrorActionPreference = 'Stop'
            . $incidentData
            $wrong = @(Get-ReviewKindError $EventData.Context)
            if ($wrong) { return $wrong }
            $review = ConvertTo-IncidentReview $EventData.Context
            $problems = @(Get-ReviewError $review)
            if ($problems) { return $problems }
            New-UDAlert -Severity success -Text "The review of $($review.service) is complete."
            New-UDElement -Tag p -Content { 'These are the checked answers. The showcase sends them nowhere.' }
            New-UDElement -Tag pre -Attributes $codeBlock.Clone() -Content { $review | ConvertTo-Json -Depth 5 }
        }
        # only for the showcase, leave it out of a copy
        # without the space the panel touches the form's button
        New-UDElement -Tag div -Attributes @{ style = @{ marginTop = '24px' } } -Content {
            New-UDExpansionPanelGroup -Children {
                New-UDExpansionPanel -Title 'Code of this example' -Children {
                    New-UDTypography -Text 'The definition behind this form, incident-form.json.'
                    New-UDSyntaxHighlighter -Code $incidentForm.TrimEnd() -Language json
                }
            }
        }
    }
}
