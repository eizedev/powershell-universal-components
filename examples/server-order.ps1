# Order one or more servers: an entry for each, a check by PowerShell and a review before the order is sent.
# The sizes are made up.
#
# Modules to install from the PowerShell Gallery:
# - PowerShellUniversal.Component.Survey
#
# How the parts work together:
# - New-UDSurveyGroup -Repeat gives each server its own entry.
# - -LoadOptions asks PowerShell for the sizes that fit the environment, and -VisibleIf shows the window in production only.
# - -OnValidateStep refuses a name used twice.
# - -OnFinish gets all answers. They come from the browser, where a reader can change them, so it checks them again
#   before anything happens. Create the ticket or start the script after that check, and only when this reader may order.

$sizes = @(
    [pscustomobject]@{ Environment = 'Test'; Name = 'Small'; Cpu = 2; MemoryGB = 8 }
    [pscustomobject]@{ Environment = 'Test'; Name = 'Medium'; Cpu = 4; MemoryGB = 16 }
    [pscustomobject]@{ Environment = 'Production'; Name = 'Medium'; Cpu = 4; MemoryGB = 16 }
    [pscustomobject]@{ Environment = 'Production'; Name = 'Large'; Cpu = 8; MemoryGB = 32 }
    [pscustomobject]@{ Environment = 'Production'; Name = 'Extra large'; Cpu = 16; MemoryGB = 64 }
)
$windows = 'Saturday night', 'Sunday morning'

New-UDApp -Title 'Order servers' -Pages @(
    New-UDPage -Name 'Order servers' -Url '/order' -DefaultHomePage -Content {
        New-UDContainer -Content {
            New-UDSurvey -Id 'order' -Review -FinishText 'Order servers' -Content {
                New-UDSurveyField -Name owner -Type Email -Label 'Owner' -Placeholder 'team@example.com' -Required
                New-UDSurveyGroup -Name servers -Label 'Servers' -Repeat -Minimum 1 -Maximum 5 -EntryTitle 'Server {panelIndex}' `
                    -AddText 'Add a server' -Content {
                    New-UDSurveyField -Name name -Label 'Server name' -Placeholder 'srv-app07' -Required `
                        -Pattern '^[A-Za-z0-9-]{1,63}$' -PatternMessage 'Use letters, digits and hyphens only.'
                    New-UDSurveyField -Name environment -Type ButtonGroup -Label 'Environment' -Required -Options 'Test', 'Production' -SameLine
                    New-UDSurveyField -Name size -Type Select -Label 'Size' -Required -LoadOptions {
                        $sizes | Where-Object Environment -EQ ([string]$EventData.Item.environment) | ForEach-Object {
                            New-UDSelectOption -Value $_.Name -Name "$($_.Name) ($($_.Cpu) CPUs, $($_.MemoryGB) GB)"
                        }
                    }
                    New-UDSurveyField -Name window -Type Select -Label 'Maintenance window' -Required `
                        -Options $windows -SameLine `
                        -VisibleIf { $Item.environment -eq 'Production' }
                }
            } -OnValidateStep {
                $names = @($EventData.Context.servers | ForEach-Object { ([string]$_.name).Trim().ToLowerInvariant() })
                for ($i = 1; $i -lt $names.Count; $i++) {
                    $first = [array]::IndexOf($names, $names[$i])
                    if ($first -lt $i) {
                        New-UDSurveyError -Field "servers[$i].name" -Message "Server $($first + 1) has the same name. Choose another one."
                    }
                }
            } -OnFinish {
                $answers = $EventData.Context
                $owner = [string]$answers.owner
                $rows = @($answers.servers | ForEach-Object {
                        $window = $_.environment -eq 'Production' ? [string]$_.window : ''
                        [pscustomobject]@{ Name = [string]$_.name; Environment = [string]$_.environment; Size = [string]$_.size; Window = $window }
                    })
                $wrong = $rows.Count -notin 1..5 -or $owner -notmatch '\A[^@\s]+@[^@\s]+\z' -or ($rows | Where-Object {
                        $row = $_
                        $row.Name -notmatch '\A[a-z0-9-]{1,63}\z' -or
                        -not ($sizes | Where-Object { $_.Environment -eq $row.Environment -and $_.Name -eq $row.Size }) -or
                        ($row.Environment -eq 'Production' -and $row.Window -notin $windows)
                    }) -or @($rows.Name | Sort-Object -Unique).Count -ne $rows.Count
                if ($wrong) {
                    New-UDAlert -Severity error -Text 'This order cannot be placed. Reload the page and fill in the form again.'
                    return
                }
                New-UDAlert -Severity success -Text "Ordered for $owner."
                New-UDTable -Title "$($rows.Count) servers" -Data $rows -Columns @(
                    New-UDTableColumn -Property Name -Title 'Name'
                    New-UDTableColumn -Property Environment -Title 'Environment'
                    New-UDTableColumn -Property Size -Title 'Size'
                    New-UDTableColumn -Property Window -Title 'Maintenance window'
                )
            }
        }
    }
)
