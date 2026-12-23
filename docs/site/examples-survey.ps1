<#
    Examples of the survey pages (docs/survey/), in the format of examples.ps1: Build-Site.ps1 runs each
    block with the real New-UDSurvey, and its list scripts for every answer they can get
    (Get-SurveyListAnswer.ps1).
#>

@(
    #region Survey
    @{ Section = 'Survey'; Title = 'What does a new virtual machine need?'; Text = 'Switch the backup on: a field for the number of days appears. Press Request without a name: the form says what is missing.'; Code = {
            New-UDSurvey -FinishText 'Request' -Content {
                New-UDSurveyField -Name name -Label 'Name' -Placeholder 'web01' -Required
                New-UDSurveyField -Name size -Type ButtonGroup -Label 'Size' -Options 'Small', 'Medium', 'Large' -Value 'Small'
                New-UDSurveyField -Name backup -Type Switch -Label 'Backup'
                New-UDSurveyField -Name keep -Type Number -Label 'Keep backups for how many days?' -Value 30 -Minimum 1 -Maximum 365 -VisibleIf { $Context.backup }
            } -OnFinish {
                Show-UDToast -Message "Requested: $($EventData.Context.name)"
            }
        }
    }
    @{ Section = 'Survey'; Title = 'Which cluster can take the new machine?'; Text = 'Choose vc-prod: the next step asks for the datacenter. Choose vc-lab: it has no datacenters, so that step is gone.'; Code = {
            # your own source goes here, such as PowerCLI or a database
            $datacenters = @{ 'vc-prod' = 'Berlin', 'Hamburg'; 'vc-lab' = @() }
            $clusters = @{ 'vc-prod/Berlin' = 'BER-A', 'BER-B'; 'vc-prod/Hamburg' = @('HAM-A'); 'vc-lab/' = 'LAB-A', 'LAB-B' }

            New-UDSurvey -FinishText 'Create machine' -Content {
                New-UDSurveyStep -Name vcenter -Label 'vCenter' -Content {
                    New-UDSurveyField -Name vcenter -Type Radio -Label 'vCenter' -Required -Options 'vc-prod', 'vc-lab'
                }
                New-UDSurveyStep -Name datacenter -Label 'Datacenter' -Content {
                    New-UDSurveyField -Name datacenter -Type Radio -Label 'Datacenter' -Required -HideWhenEmpty -LoadOptions {
                        $datacenters[[string]$EventData.Context.vcenter]
                    }
                }
                New-UDSurveyStep -Name machine -Label 'Machine' -Content {
                    New-UDSurveyField -Name cluster -Type Select -Label 'Cluster' -Required -LoadOptions {
                        $clusters["$($EventData.Context.vcenter)/$($EventData.Context.datacenter)"]
                    }
                    New-UDSurveyField -Name name -Label 'Name' -Required
                }
            } -OnFinish {
                $answers = $EventData.Context
                [string]$cluster, [string]$name = $answers.cluster, $answers.name
                if ($cluster -notin $clusters["$($answers.vcenter)/$($answers.datacenter)"]) {
                    return New-UDSurveyError -Field cluster -Message 'Choose a cluster of the list.'
                }
                New-UDAlert -Severity success -Text "$name will run on $cluster."
            }
        }
    }
    @{ Section = 'Survey'; Title = 'Who needs access to which share?'; Text = 'The whole form is JSON. The list of shares comes from PowerShell, because JSON holds no script.'; Code = {
            $definition = @'
{
  "pages": [
    {
      "name": "access",
      "elements": [
        { "type": "text", "name": "account", "title": "Account", "isRequired": true },
        { "type": "dropdown", "name": "share", "title": "Share", "isRequired": true },
        { "type": "radiogroup", "name": "right", "title": "Right", "choices": ["Read", "Change"], "defaultValue": "Read" },
        { "type": "comment", "name": "reason", "title": "Why change?", "visibleIf": "{right} = 'Change'", "isRequired": true }
      ]
    }
  ]
}
'@
            New-UDSurvey -Definition $definition -FinishText 'Request access' -LoadOptions @{
                share = { 'Finance', 'Projects', 'Public' }
            } -OnFinish {
                Show-UDToast -Message "$($EventData.Context.account): $($EventData.Context.share)"
            }
        }
    }
    @{ Section = 'Survey'; Title = 'What does each script get?'; Text = 'Go through the three steps. Below the form the page shows the $EventData of the last script that would run on the server.'; Code = {
            New-UDSurvey -Review -Content {
                New-UDSurveyStep -Name who -Label 'Who' -Content {
                    New-UDSurveyField -Name account -Label 'Account' -Required -Value 'anna'
                }
                New-UDSurveyStep -Name when -Label 'When' -Content {
                    New-UDSurveyField -Name from -Type Date -Label 'From' -Required -Value '2027-01-04'
                    New-UDSurveyField -Name until -Type Date -Label 'Until' -SameLine
                }
                New-UDSurveyStep -Name why -Label 'Why' -Content {
                    New-UDSurveyField -Name reason -Type Multiline -Label 'Reason'
                }
            } -OnValidateStep {
                [string]$from, [string]$until = $EventData.Context.from, $EventData.Context.until
                if ($EventData.CurrentStep -eq 'when' -and $until -and $until -lt $from) {
                    New-UDSurveyError -Field until -Message 'Choose a day after the first one.'
                }
            } -OnStepChange {
                Write-PSULog -Message "Now on $($EventData.CurrentStep)" -Level Information
            } -OnFinish {
                [string]$from, [string]$until = $EventData.Context.from, $EventData.Context.until
                if ($until -and $until -lt $from) {
                    return New-UDSurveyError -Field until -Message 'Choose a day after the first one.'
                }
                Show-UDToast -Message "Requested for $($EventData.Context.account)"
            }
        }
    }
    @{ Section = 'Survey'; Title = 'How do I order several servers in one request?'; Text = 'Press Add a server: each server has its own fields, and only one for Production asks for a change number. Review shows them all.'; Code = {
            New-UDSurvey -Review -FinishText 'Order' -Content {
                New-UDSurveyGroup -Name servers -Label 'Servers' -Repeat -Minimum 1 -Maximum 10 -EntryTitle 'Server {panelIndex}' -AddText 'Add a server' -Content {
                    New-UDSurveyField -Name name -Label 'Name' -Placeholder 'web01' -Required
                    New-UDSurveyField -Name size -Type ButtonGroup -Label 'Size' -Options 'Small', 'Medium', 'Large' -Value 'Small'
                    New-UDSurveyField -Name environment -Type ButtonGroup -Label 'Environment' -Options 'Test', 'Production' -Value 'Test' -SameLine
                    New-UDSurveyField -Name change -Label 'Change number' -Required -VisibleIf { $Item.environment -eq 'Production' }
                }
            } -OnFinish {
                $names = @()
                foreach ($server in $EventData.Context.servers) {
                    [string]$name = $server.name
                    if ($name -in $names) {
                        return New-UDSurveyError -Field "servers[$($names.Count)].name" -Message 'Another server has this name.'
                    }
                    $names += $name
                }
                foreach ($server in $EventData.Context.servers) {
                    # your own command goes here, once per server
                    New-UDAlert -Severity success -Text "$($server.name): $($server.size), $($server.environment)"
                }
            }
        }
    }
    @{ Section = 'Survey'; Title = 'How does a form take my app''s colours?'; Text = 'A colour for buttons and marks, and no cards. -Style sets both for this form only.'; Code = {
            New-UDSurvey -Content {
                New-UDSurveyField -Name title -Label 'Title' -Value 'Printer on floor 3 is offline'
                New-UDSurveyField -Name urgency -Type Radio -Label 'Urgency' -Options 'Low', 'Normal', 'High' -Value 'Normal'
            } -Style @{
                '--psu-survey-accent'       = '#00838f'
                '--psu-survey-card'         = 'transparent'
                '--psu-survey-card-border'  = 'transparent'
                '--psu-survey-card-padding' = '0px'
            }
        }
    }
    #endregion
)
