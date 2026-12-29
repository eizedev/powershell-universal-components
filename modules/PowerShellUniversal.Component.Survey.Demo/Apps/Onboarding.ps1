# The page "Onboarding" of the showcase app: a form whose fields are the rows of a table.

# One row per field. ConvertTo-FormField in Onboarding.Data.ps1 says which columns and types it reads.
$onboardingFile = Join-Path $PSScriptRoot 'onboarding-form.csv'

# the checks; each script that uses them loads this file, see Showcase.ps1
$onboardingData = Join-Path $PSScriptRoot 'Onboarding.Data.ps1'

New-UDPage -Name 'Onboarding' -Url '/onboarding' -Content {
    # a row that New-UDSurveyField refuses stops the page: the form would go on without its field
    $ErrorActionPreference = 'Stop'
    # read when the page opens: a new row is a new field, without a restart of the app
    . $onboardingData
    $fields = @(ConvertTo-FormField (Import-Csv -LiteralPath $onboardingFile))
    New-UDElement -Tag div -Attributes $column.Clone() -Content {
        New-UDTypography -Variant h5 -Text 'Announce a new colleague'
        New-UDElement -Tag p -Attributes $question.Clone() -Content {
            New-UDElement -Tag strong -Content { 'Can a form come from a table?' }
            ' Each field is a row with its step, its type and its condition: choose External, and the two rows with that condition show. The rows are in a CSV file, see Code of this example below the form, and ConvertTo-FormField in Onboarding.Data.ps1 makes fields of them. The rows of a SQL query work the same way.'
        }
        New-UDSurvey -Locale en-GB -Id 'onboarding' -FinishText 'Announce' -Content {
            # not Group-Object, which sorts the steps by name
            foreach ($step in $fields.Step | Select-Object -Unique -CaseInsensitive) {
                New-UDSurveyStep -Label $step -Content {
                    # not one pipeline: its commands would wrap the message about a refused row
                    $ofStep = $fields | Where-Object Step -EQ $step | Select-Object -ExcludeProperty Step, When -Property *
                    $ofStep | New-UDSurveyField
                }
            }
        } -OnFinish {
            $ErrorActionPreference = 'Stop'
            . $onboardingData
            $fields = @(ConvertTo-FormField (Import-Csv -LiteralPath $onboardingFile))
            $checked = @(Test-FormAnswer -Field $fields -Answers $EventData.Context)
            $problems = @(foreach ($entry in $checked) { if ($entry.Problem) { New-UDSurveyError -Field $entry.Name -Message $entry.Problem } })
            if ($problems) { return $problems }
            $person = [ordered]@{}
            foreach ($entry in $checked) { $person[$entry.Name] = $entry.Value }
            New-UDAlert -Severity success -Text "$($person.name) is announced."
            New-UDElement -Tag p -Content { 'These are the checked answers. The showcase sends them nowhere.' }
            New-UDElement -Tag pre -Attributes $codeBlock.Clone() -Content { $person | ConvertTo-Json -Depth 5 }
        }
        # only for the showcase, leave it out of a copy
        # without the space the panel touches the form's button
        New-UDElement -Tag div -Attributes @{ style = @{ marginTop = '24px' } } -Content {
            New-UDExpansionPanelGroup -Children {
                New-UDExpansionPanel -Title 'Code of this example' -Children {
                    New-UDTypography -Text 'The rows behind this form, onboarding-form.csv.'
                    New-UDSyntaxHighlighter -Code (Get-Content -LiteralPath $onboardingFile -Raw).TrimEnd() -Language csv
                }
            }
        }
    }
}
