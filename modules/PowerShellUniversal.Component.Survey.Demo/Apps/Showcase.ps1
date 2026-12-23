<#
    Showcase app for PowerShellUniversal.Component.Survey: three forms with invented data.
    Server: a request whose lists and steps follow the answers, with a draft that survives a reload.
    Onboarding: a form whose fields are the rows of onboarding-form.csv.
    Incident review: a SurveyJS definition from incident-form.json, with a list from PowerShell.

    The answers come from the reader's browser, and a reader can send other ones than the form would:
    every list script and every -OnFinish checks an answer against the data before it uses it. Nothing
    leaves the app: the draft lives in $Session, in the server's memory for the reader's session, and a
    finished form shows what PowerShell received.

    Use it through the module (an app's content is then: New-UDSurveyShowcase), or copy this file and the
    two files next to it into an app.
#>

#region Server data: three tables, as a CMDB or a SQL query returns them
$vcenters = @(
    [pscustomobject]@{ Name = 'vc-berlin'; Label = 'Berlin (two datacenters)' }
    [pscustomobject]@{ Name = 'vc-hamburg'; Label = 'Hamburg (two datacenters)' }
    [pscustomobject]@{ Name = 'vc-lab'; Label = 'Lab (no datacenters)' }
)
# the lab's clusters stand directly below its vCenter
$clusters = @(
    [pscustomobject]@{ VCenter = 'vc-berlin'; Datacenter = 'Berlin East'; Name = 'BE-GEN-01' }
    [pscustomobject]@{ VCenter = 'vc-berlin'; Datacenter = 'Berlin East'; Name = 'BE-SQL-01' }
    [pscustomobject]@{ VCenter = 'vc-berlin'; Datacenter = 'Berlin West'; Name = 'BW-GEN-01' }
    [pscustomobject]@{ VCenter = 'vc-hamburg'; Datacenter = 'Hamburg Port'; Name = 'HP-GEN-01' }
    [pscustomobject]@{ VCenter = 'vc-hamburg'; Datacenter = 'Hamburg Airport'; Name = 'HA-GEN-01' }
    [pscustomobject]@{ VCenter = 'vc-lab'; Datacenter = $null; Name = 'LAB-01' }
)
$datastores = @(
    [pscustomobject]@{ Cluster = 'BE-GEN-01'; Name = 'be-gen-ssd-01'; FreeGB = 900 }
    [pscustomobject]@{ Cluster = 'BE-GEN-01'; Name = 'be-gen-hdd-01'; FreeGB = 6000 }
    [pscustomobject]@{ Cluster = 'BE-SQL-01'; Name = 'be-sql-nvme-01'; FreeGB = 1500 }
    [pscustomobject]@{ Cluster = 'BE-SQL-01'; Name = 'be-sql-nvme-02'; FreeGB = 700 }
    [pscustomobject]@{ Cluster = 'BW-GEN-01'; Name = 'bw-gen-ssd-01'; FreeGB = 1200 }
    [pscustomobject]@{ Cluster = 'HP-GEN-01'; Name = 'hp-gen-ssd-01'; FreeGB = 800 }
    [pscustomobject]@{ Cluster = 'HP-GEN-01'; Name = 'hp-gen-hdd-01'; FreeGB = 5000 }
    [pscustomobject]@{ Cluster = 'HA-GEN-01'; Name = 'ha-gen-ssd-01'; FreeGB = 1000 }
    [pscustomobject]@{ Cluster = 'LAB-01'; Name = 'lab-hdd-01'; FreeGB = 400 }
)
$images = @(
    [pscustomobject]@{ VCenter = 'vc-berlin'; Name = 'Windows Server 2025' }
    [pscustomobject]@{ VCenter = 'vc-berlin'; Name = 'Windows Server 2022' }
    [pscustomobject]@{ VCenter = 'vc-berlin'; Name = 'Ubuntu 24.04 LTS' }
    [pscustomobject]@{ VCenter = 'vc-hamburg'; Name = 'Windows Server 2025' }
    [pscustomobject]@{ VCenter = 'vc-hamburg'; Name = 'Red Hat Enterprise Linux 9' }
    [pscustomobject]@{ VCenter = 'vc-lab'; Name = 'Ubuntu 24.04 LTS' }
    [pscustomobject]@{ VCenter = 'vc-lab'; Name = 'Debian 13' }
)
$takenNames = 'srv-web01', 'srv-sql01'
$cpuCounts = 2, 4, 8, 16
$serverSteps = 'purpose', 'vcenter', 'datacenter', 'machine', 'storage'

# The checks are script blocks: PSU hands the variables of the app script to pages and handlers, but not
# the functions of a script that a module runs. A block runs in the scope it was made in: hand it the
# tables, draw no PSU components in it, and use no $_ in a nested block, which is empty there.

# what is wrong with the machine's name, or nothing
$readNameProblem = {
    param($Name, $TakenNames)
    if ($Name -cnotmatch '^srv-[a-z0-9]{3,11}$') { return 'srv- and 3 to 11 small letters or digits.' }
    if ($Name -in $TakenNames) { 'This name is taken. Choose another one.' }
}
# errors at the disks: each one on a datastore of the cluster, and together no larger than its free space
$readDiskError = {
    param($Disks, $Stores)
    if (@($Disks).Count -notin 1..4) { return New-UDSurveyError -Field disks -Message 'A server has one to four disks.' }
    $used = @{}
    $index = 0
    foreach ($disk in $Disks) {
        $store = $Stores | Where-Object Name -EQ $disk.datastore
        $size = $disk.size -as [int]
        if ($size -lt 10 -or $size -gt 4000) {
            New-UDSurveyError -Field "disks[$index].size" -Message 'A disk has 10 to 4000 GB.'
        } elseif (-not $store) {
            New-UDSurveyError -Field "disks[$index].datastore" -Message 'Choose a datastore of the cluster.'
        } else {
            $used[$store.Name] += $size
            if ($used[$store.Name] -gt $store.FreeGB) {
                New-UDSurveyError -Field "disks[$index].datastore" -Message "The disks need $($used[$store.Name]) GB there, $($store.FreeGB) GB are free."
            }
        }
        $index++
    }
}
# errors in the other answers of the request; $Clusters and $Images hold only what the chosen place offers
$readRequestError = {
    param($Answers, $VCenters, $Clusters, $Images, $CpuCounts)
    if ($Answers.environment -notin 'Test', 'Staging', 'Production') { New-UDSurveyError -Field environment -Message 'Choose an environment.' }
    if ($Answers.environment -eq 'Production' -and $Answers.change -notmatch '^CHG\d{7}$') { New-UDSurveyError -Field change -Message 'CHG and seven digits.' }
    if ($Answers.owner -notmatch '^[^@\s]+@[^@\s]+$') { New-UDSurveyError -Field owner -Message 'An email address.' }
    if ($Answers.vcenter -notin $VCenters.Name) { return New-UDSurveyError -Field vcenter -Message 'Choose a vCenter of the list.' }
    if ($Answers.image -notin $Images.Name) { New-UDSurveyError -Field image -Message 'Choose an operating system of the list.' }
    if ($Answers.cluster -notin $Clusters.Name) { New-UDSurveyError -Field cluster -Message 'Choose a cluster of the list.' }
    if ($Answers.cpu -notin $CpuCounts) { New-UDSurveyError -Field cpu -Message 'Choose a number of CPUs.' }
    if (($Answers.memory -as [int]) -notin 8..128) { New-UDSurveyError -Field memory -Message '8 to 128 GB.' }
}
#endregion

#region Onboarding and incident data
# one row per field: Step, Name, Label, Type, Options (separated by |), Required, VisibleIf, Pattern, ...
$onboardingRows = Import-Csv -LiteralPath (Join-Path $PSScriptRoot 'onboarding-form.csv')
$incidentForm = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'incident-form.json') -Raw
$services = 'Customer portal', 'File service', 'Mail', 'Remote access', 'Webshop'

# errors in answers to a form from rows: what a row says about its field holds on the server too
$readRowError = {
    param($Rows, $Answers)
    foreach ($row in $Rows) {
        # one answer, or several of a list
        $given = @(foreach ($answer in $Answers.($row.Name)) { if ("$answer") { "$answer" } })
        $offered = $row.Options -split '\|'
        if (-not $given) {
            # a field with a condition may be hidden, then it has no answer
            if ($row.Required -eq 'true' -and -not $row.VisibleIf) { New-UDSurveyError -Field $row.Name -Message "$($row.Label) is missing." }
        } elseif ($row.Options -and @(foreach ($answer in $given) { $answer -notin $offered }) -contains $true) {
            New-UDSurveyError -Field $row.Name -Message 'Choose from the list.'
        } elseif ($row.Pattern -and $given[0] -notmatch $row.Pattern) {
            New-UDSurveyError -Field $row.Name -Message $row.PatternMessage
        }
    }
}
#endregion

#region What the pages share
# a form as wide as a desktop window reads badly: text and form share one column
$column = @{ style = @{ maxWidth = '820px'; margin = '0 auto'; padding = '8px 0 32px' } }
$codeBlock = @{ style = @{ margin = '0'; padding = '16px'; maxHeight = '420px'; overflow = 'auto'; fontSize = '13px'; border = '1px solid rgba(128, 128, 128, 0.4)'; borderRadius = '8px' }; tabIndex = 0 }
$question = @{ style = @{ margin = '8px 0 24px'; lineHeight = '1.5' } }
# what a page shows below its form
$below = @{ style = @{ marginTop = '32px' } }
# PSU's table is as wide as its parent and has a margin of 8px: moved back, it lines up with the form
$tableFrame = @{ style = @{ margin = '0 8px 0 -8px' } }
#endregion

New-UDApp -Title 'Survey for PowerShell Universal' -Pages @(
    New-UDPage -Name 'Server' -Url '/server' -Content {
        New-UDElement -Tag div -Attributes $column -Content {
            New-UDTypography -Variant h5 -Text 'Request a server'
            New-UDElement -Tag p -Attributes $question -Content {
                New-UDElement -Tag strong -Content { 'How does a step show only when it applies?' }
                ' Choose the lab: it has no datacenters, so that step goes. Your draft is saved with every step; reload the page and go on where you were.'
            }
            $draft = $Session:SurveyShowcaseDraft
            $start = if ($draft) { @{ Context = $draft.Answers; ActiveStep = $draft.Step } } else { @{} }
            New-UDSurvey -Id 'server' -Review -FinishText 'Request server' @start -Content {
                New-UDSurveyStep -Name purpose -Label 'Purpose' -Content {
                    New-UDSurveyField -Name environment -Type ButtonGroup -Label 'Environment' -Required -Options 'Test', 'Staging', 'Production'
                    New-UDSurveyField -Name change -Label 'Change number' -HelperText 'Production needs an approved change.' -Placeholder 'CHG0041872' -Required `
                        -VisibleIf { $Context.environment -eq 'Production' } -Pattern '^CHG\d{7}$' -PatternMessage 'CHG and seven digits.'
                    New-UDSurveyField -Name owner -Type Email -Label 'Owner' -Placeholder 'team@example.com' -Required
                    New-UDSurveyField -Name neededBy -Type Date -Label 'Needed by' -Minimum (Get-Date).Date -SameLine
                }
                New-UDSurveyStep -Name vcenter -Label 'vCenter' -Content {
                    New-UDSurveyField -Name vcenter -Type Radio -Label 'Where should it run?' -Required -Options $vcenters -ValueProperty Name -LabelProperty Label
                    New-UDSurveyField -Name image -Type Select -Label 'Operating system' -HelperText 'Each vCenter has its own templates: another vCenter clears this answer.' -Required -ClearOn vcenter `
                        -ValueProperty Name -LoadOptions { $images | Where-Object VCenter -EQ $EventData.Context.vcenter }
                }
                New-UDSurveyStep -Name datacenter -Label 'Datacenter' -Content {
                    # an empty list hides the field, and a step without a field is left out
                    New-UDSurveyField -Name datacenter -Type Radio -Label 'Datacenter' -Required -HideWhenEmpty -LoadOptions {
                        $clusters | Where-Object { $_.VCenter -eq $EventData.Context.vcenter -and $_.Datacenter } | ForEach-Object Datacenter | Select-Object -Unique
                    }
                }
                New-UDSurveyStep -Name machine -Label 'Machine' -Content {
                    New-UDSurveyField -Name cluster -Type Select -Label 'Cluster' -Required -ValueProperty Name -LoadOptions {
                        $clusters | Where-Object { $_.VCenter -eq $EventData.Context.vcenter -and $_.Datacenter -eq $EventData.Context.datacenter }
                    }
                    New-UDSurveyField -Name name -Label 'Server name' -HelperText 'srv-web01 is taken: PowerShell checks it on Next.' -Placeholder 'srv-app07' -Required -SameLine `
                        -Pattern '^srv-[a-z0-9]{3,11}$' -PatternMessage 'srv- and 3 to 11 small letters or digits.'
                    New-UDSurveyField -Name cpu -Type ButtonGroup -Label 'CPUs' -Required -Options $cpuCounts -Value 2
                    New-UDSurveyField -Name memory -Type Slider -Label 'Memory (GB)' -Minimum 8 -Maximum 128 -Value 16
                    New-UDSurveyField -Name backup -Type Switch -Label 'Nightly backup' -Value $true
                    New-UDSurveyField -Name keep -Type ButtonGroup -Label 'Keep backups (days)' -Options 7, 30, 90 -Value 30 -SameLine -VisibleIf { $Context.backup }
                }
                New-UDSurveyStep -Name storage -Label 'Storage' -Content {
                    New-UDSurveyGroup -Name disks -Label 'Disks' -Repeat -Minimum 1 -Maximum 4 -EntryTitle 'Disk {panelIndex}' -AddText 'Add a disk' -Content {
                        New-UDSurveyField -Name size -Type Number -Label 'Size (GB)' -Required -Minimum 10 -Maximum 4000
                        New-UDSurveyField -Name datastore -Type Select -Label 'Datastore' -HelperText 'Only those with enough free space.' -Required -SameLine -LoadOptions {
                            $size = $EventData.Item.size -as [int]
                            $datastores | Where-Object { $_.Cluster -eq $EventData.Context.cluster -and $_.FreeGB -ge $size } |
                                ForEach-Object { New-UDSelectOption -Name "$($_.Name) ($($_.FreeGB) GB free)" -Value $_.Name }
                        }
                    }
                }
            } -OnValidateStep {
                $answers = $EventData.Context
                if ($EventData.CurrentStep -eq 'machine') {
                    $problem = & $readNameProblem $answers.name $takenNames
                    if ($problem) { New-UDSurveyError -Field name -Message $problem }
                } elseif ($EventData.CurrentStep -eq 'storage') {
                    & $readDiskError $answers.disks ($datastores | Where-Object Cluster -EQ $answers.cluster)
                }
            } -OnStepChange {
                if ($EventData.CurrentStep -in $serverSteps) {
                    $Session:SurveyShowcaseDraft = @{ Answers = $EventData.Context | ConvertTo-Json -Depth 5; Step = $EventData.CurrentStep }
                }
            } -OnFinish {
                # the browser has checked most of this; what counts is checked here
                $answers = $EventData.Context
                $place = $clusters | Where-Object { $_.VCenter -eq $answers.vcenter -and $_.Datacenter -eq $answers.datacenter }
                $problems = @(
                    & $readRequestError $answers $vcenters $place ($images | Where-Object VCenter -EQ $answers.vcenter) $cpuCounts
                    & $readNameProblem $answers.name $takenNames | ForEach-Object { New-UDSurveyError -Field name -Message $_ }
                    & $readDiskError $answers.disks ($datastores | Where-Object Cluster -EQ $answers.cluster)
                )
                if ($problems) { return $problems }
                $Session:SurveyShowcaseDraft = $null
                New-UDAlert -Severity success -Text "$($answers.name) on $($answers.cluster) is requested."
                New-UDElement -Tag p -Content { 'This is what PowerShell received. The showcase sends it nowhere.' }
                New-UDElement -Tag pre -Attributes $codeBlock -Content { $answers | ConvertTo-Json -Depth 5 }
            }
            New-UDElement -Tag p -Content {
                New-UDButton -Text 'Discard the draft and start again' -Variant text -OnClick {
                    $Session:SurveyShowcaseDraft = $null
                    Invoke-UDJavaScript -JavaScript 'window.location.reload()'
                }
            }
        }
    }
    New-UDPage -Name 'Onboarding' -Url '/onboarding' -Content {
        New-UDElement -Tag div -Attributes $column -Content {
            New-UDTypography -Variant h5 -Text 'Announce a new colleague'
            New-UDElement -Tag p -Attributes $question -Content {
                New-UDElement -Tag strong -Content { 'Can a form come from a table?' }
                ' Each field is a row of a CSV file, shown below the form. A SQL query works the same way: a new row is a new field.'
            }
            New-UDSurvey -Id 'onboarding' -FinishText 'Announce' -Content {
                # not Group-Object, which sorts the steps by name
                foreach ($step in $onboardingRows.Step | Select-Object -Unique) {
                    New-UDSurveyStep -Label $step -Content {
                        # text from a CSV file becomes the types the parameters take
                        $onboardingRows | Where-Object Step -EQ $step | Select-Object -ExcludeProperty Step, Options, Required, SameLine -Property *,
                            @{ Name = 'Options'; Expression = { $_.Options ? $_.Options -split '\|' : $null } },
                            @{ Name = 'Required'; Expression = { $_.Required -eq 'true' } },
                            @{ Name = 'SameLine'; Expression = { $_.SameLine -eq 'true' } } | New-UDSurveyField
                    }
                }
            } -OnFinish {
                $problems = @(& $readRowError $onboardingRows $EventData.Context)
                if ($problems) { return $problems }
                New-UDAlert -Severity success -Text "$($EventData.Context.name) is announced."
                New-UDElement -Tag p -Content { 'This is what PowerShell received. The showcase sends it nowhere.' }
                New-UDElement -Tag pre -Attributes $codeBlock -Content { $EventData.Context | ConvertTo-Json -Depth 5 }
            }
            New-UDElement -Tag div -Attributes $below -Content {
                New-UDTypography -Variant h6 -Text 'The rows behind this form' -GutterBottom
                New-UDElement -Tag div -Attributes $tableFrame -Content {
                    New-UDTable -Id 'onboarding-rows' -Dense -Data $onboardingRows -Columns @(
                        foreach ($name in 'Step', 'Label', 'Type', 'Options', 'Required', 'VisibleIf') { New-UDTableColumn -Property $name -Title $name }
                    )
                }
            }
        }
    }
    New-UDPage -Name 'Incident review' -Url '/incident' -Content {
        New-UDElement -Tag div -Attributes $column -Content {
            New-UDTypography -Variant h5 -Text 'Review an incident'
            New-UDElement -Tag p -Attributes $question -Content {
                New-UDElement -Tag strong -Content { 'Can a form come from a JSON file?' }
                ' The file is a SurveyJS definition, shown below the form. It can use question types that have no command, such as a rating, a table and a ranking. The list of services comes from PowerShell.'
            }
            New-UDSurvey -Id 'incident' -FinishText 'Save review' -Definition $incidentForm -LoadOptions @{ service = { $services } } -OnFinish {
                $answers = $EventData.Context
                if ($answers.service -notin $services) { return New-UDSurveyError -Field service -Message 'Choose a service of the list.' }
                if ($answers.severity -notin 1..5) { return New-UDSurveyError -Field severity -Message 'Choose 1 to 5.' }
                New-UDAlert -Severity success -Text "The review of $($answers.service) is complete."
                New-UDElement -Tag p -Content { 'This is what PowerShell received. The showcase sends it nowhere.' }
                New-UDElement -Tag pre -Attributes $codeBlock -Content { $answers | ConvertTo-Json -Depth 5 }
            }
            New-UDElement -Tag div -Attributes $below -Content {
                New-UDTypography -Variant h6 -Text 'The definition behind this form' -GutterBottom
                New-UDElement -Tag pre -Attributes $codeBlock -Content { $incidentForm }
            }
        }
    }
)
