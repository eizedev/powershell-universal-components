# The page "Server" of the showcase app: a request whose lists and steps follow the answers.

# the tables, the limits and the checks; each script that checks loads this file again, see Showcase.ps1
$serverData = Join-Path $PSScriptRoot 'Server.Data.ps1'
. $serverData
# the names of the steps below. The browser names the step of a draft: only one of these is saved, a form
# cannot start on another
$serverSteps = 'purpose', 'vcenter', 'datacenter', 'machine', 'storage'

# only for the showcase, leave it out of a copy: the page shows its own lines
$datacenterStep = Get-SourceLine -File 'Server.ps1' -Region 'The datacenter step'

New-UDPage -Name 'Server' -Url '/server' -Content {
    New-UDElement -Tag div -Attributes $column.Clone() -Content {
        New-UDTypography -Variant h5 -Text 'Request a server'
        New-UDElement -Tag p -Attributes $question.Clone() -Content {
            New-UDElement -Tag strong -Content { 'How does a step show only when it applies?' }
            ' The Datacenter step has one field. Its list comes from PowerShell, and an empty list hides the step. Fill in the first step, then choose Berlin and after it the lab, and watch the steps. Your draft is saved whenever you go to another step or to the review; what you type on a step is not saved before that.'
        }
        $draft = $Session:SurveyShowcaseDraft
        $start = if ($draft) { @{ Context = $draft.Answers; ActiveStep = $draft.Step } } else { @{} }
        New-UDSurvey -Id 'server' -Review -FinishText 'Request server' @start -Content {
            New-UDSurveyStep -Name purpose -Label 'Purpose' -Content {
                New-UDSurveyField -Name environment -Type ButtonGroup -Label 'Environment' -Required -Options $environments
                New-UDSurveyField -Name change -Label 'Change number' -HelperText 'Production needs an approved change: CHG and seven digits.' -Placeholder 'CHG0041872' -Required `
                    -VisibleIf { $Context.environment -eq 'Production' } @changeRule
                New-UDSurveyField -Name owner -Type Email -Label 'Owner' -Placeholder 'team@example.com' -Required
                New-UDSurveyField -Name neededBy -Type Date -Label 'Needed by' -Minimum (Get-Date).Date -SameLine
            }
            New-UDSurveyStep -Name vcenter -Label 'vCenter' -Content {
                New-UDSurveyField -Name vcenter -Type Radio -Label 'Where should it run?' -HelperText 'The lab has no datacenters, so it has no Datacenter step.' -Required -Options $vcenters -ValueProperty Name -LabelProperty Label
                New-UDSurveyField -Name image -Type Select -Label 'Operating system' -HelperText 'Each vCenter has its own templates: another vCenter clears this answer.' -Required -ClearOn vcenter `
                    -ValueProperty Name -LoadOptions { $images | Where-Object VCenter -EQ ([string]$EventData.Context.vcenter) }
            }
            #region The datacenter step
            New-UDSurveyStep -Name datacenter -Label 'Datacenter' -Content {
                New-UDSurveyField -Name datacenter -Type Radio -Required -HideWhenEmpty -LoadOptions {
                    [string]$vcenter = $EventData.Context.vcenter
                    $clusters | Where-Object { $_.VCenter -eq $vcenter -and $_.Datacenter } |
                        ForEach-Object Datacenter | Select-Object -Unique
                }
            }
            #endregion
            New-UDSurveyStep -Name machine -Label 'Machine' -Content {
                New-UDSurveyField -Name cluster -Type Select -Label 'Cluster' -Required -ValueProperty Name -LoadOptions {
                    [string]$vcenter = $EventData.Context.vcenter
                    [string]$datacenter = $EventData.Context.datacenter
                    $clusters | Where-Object { $_.VCenter -eq $vcenter -and $_.Datacenter -eq $datacenter }
                }
                New-UDSurveyField -Name name -Label 'Server name' -HelperText 'srv- and 3 to 11 lowercase letters or digits. Try srv-web01: it is taken, PowerShell checks it on Next.' -Placeholder 'srv-app07' -Required -SameLine @nameRule
                New-UDSurveyField -Name cpu -Type ButtonGroup -Label 'CPUs' -Required -Options $cpuCounts -Value 2
                New-UDSurveyField -Name memory -Type Slider -Label 'Memory (GB)' -Value 16 @memoryRange
                New-UDSurveyField -Name backup -Type Switch -Label 'Nightly backup' -Value $true
                New-UDSurveyField -Name keep -Type ButtonGroup -Label 'Keep backups (days)' -Required -Options $backupDays -Value 30 -SameLine -VisibleIf { $Context.backup }
            }
            New-UDSurveyStep -Name storage -Label 'Storage' -Content {
                New-UDSurveyGroup -Name disks -Label 'Disks' -Repeat @diskCount -EntryTitle 'Disk {panelIndex}' -AddText 'Add a disk' -Content {
                    New-UDSurveyField -Name size -Type Number -Label 'Size (GB)' -Required @diskRange
                    New-UDSurveyField -Name datastore -Type Select -Label 'Datastore' -HelperText 'Only those with enough free space.' -Required -SameLine -LoadOptions {
                        [string]$cluster = $EventData.Context.cluster
                        $size = [string]$EventData.Item.size -as [double]
                        $datastores | Where-Object { $_.Cluster -eq $cluster -and $_.FreeGB -ge $size } |
                            ForEach-Object { New-UDSelectOption -Name "$($_.Name) ($($_.FreeGB) GB free)" -Value $_.Name }
                    }
                }
            }
        } -OnValidateStep {
            $ErrorActionPreference = 'Stop'
            . $serverData
            $wrong = @(Get-RequestKindError $EventData.Context)
            if ($wrong) { return $wrong }
            $request = ConvertTo-ServerRequest $EventData.Context
            $problems = @(switch ($EventData.CurrentStep) {
                    'machine' { Get-MachineError $request }
                    'storage' { Get-DiskError $request }
                })
            if ($problems) { return $problems }
            # the review is no step of its own: the draft is saved here before it opens
            if ($EventData.CurrentStep -eq 'storage') {
                $Session:SurveyShowcaseDraft = @{ Answers = $EventData.Context | ConvertTo-Json -Depth 5; Step = 'storage' }
            }
        } -OnStepChange {
            if ($EventData.CurrentStep -in $serverSteps) {
                $Session:SurveyShowcaseDraft = @{ Answers = $EventData.Context | ConvertTo-Json -Depth 5; Step = $EventData.CurrentStep }
            }
        } -OnFinish {
            $ErrorActionPreference = 'Stop'
            # the browser has checked most of this; what counts is checked here
            . $serverData
            $wrong = @(Get-RequestKindError $EventData.Context)
            if ($wrong) { return $wrong }
            $request = ConvertTo-ServerRequest $EventData.Context
            $problems = @(
                Get-PurposeError $request
                Get-PlaceError $request
                Get-MachineError $request
                Get-DiskError $request
            )
            if ($problems) { return $problems }
            $Session:SurveyShowcaseDraft = $null
            New-UDAlert -Severity success -Text "$($request.name) on $($request.cluster) is requested."
            New-UDElement -Tag p -Content { 'These are the checked answers. The showcase sends them nowhere.' }
            New-UDElement -Tag pre -Attributes $codeBlock.Clone() -Content { $request | ConvertTo-Json -Depth 5 }
        }
        New-UDElement -Tag p -Content {
            New-UDButton -Text 'Discard the draft and start again' -Variant text -OnClick {
                $Session:SurveyShowcaseDraft = $null
                Invoke-UDJavaScript -JavaScript 'window.location.reload()'
            }
        }
        # only for the showcase, leave it out of a copy
        New-UDElement -Tag div -Attributes $below.Clone() -Content {
            New-UDTypography -Variant h6 -Text 'The datacenter step of this form' -GutterBottom
            New-UDElement -Tag pre -Attributes $codeBlock.Clone() -Content { $datacenterStep }
            New-UDElement -Tag p -Attributes $question.Clone() -Content { 'The table $clusters is in Server.Data.ps1.' }
        }
    }
}
