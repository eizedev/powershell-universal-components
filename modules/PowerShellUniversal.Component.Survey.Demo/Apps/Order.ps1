# The page "Server order" of the showcase app: several servers in one request, an entry for each.

# the sizes, the limits and the checks; each script that checks loads this file again, see Showcase.ps1
$orderData = Join-Path $PSScriptRoot 'Order.Data.ps1'
. $orderData

# only for the showcase, leave it out of a copy: the page shows its own lines
$orderEntry = Get-SourceLine -File 'Order.ps1' -Region 'The entry of a server'
$orderNames = Get-SourceLine -File 'Order.Data.ps1' -Region 'The check of the names'

New-UDPage -Name 'Server order' -Url '/order' -Content {
    New-UDElement -Tag div -Attributes $column.Clone() -Content {
        New-UDTypography -Variant h5 -Text 'Order several servers'
        New-UDElement -Tag p -Attributes $question.Clone() -Content {
            New-UDElement -Tag strong -Content { 'How do I order several servers in one request?' }
            ' Each server is an entry with its own fields. Its environment decides which sizes PowerShell offers for it, and only Production asks for a maintenance window. Add a second server with the name of the first and press Review: the message stands at the second one.'
        }
        New-UDSurvey -Id 'order' -Review -FinishText 'Order servers' -Content {
            New-UDSurveyField -Name owner -Type Email -Label 'Owner of all servers' -Placeholder 'team@example.com' -Required
            #region The entry of a server
            New-UDSurveyGroup -Name servers -Label 'Servers' -Repeat @serverCount `
                -EntryTitle 'Server {panelIndex}' -AddText 'Add a server' -Content {
                New-UDSurveyField -Name name -Label 'Server name' -Placeholder 'srv-app07' -Required @nameRule
                New-UDSurveyField -Name environment -Type ButtonGroup -Label 'Environment' -Required `
                    -Options $environments -SameLine
                # the list of this entry, from the environment of this entry
                New-UDSurveyField -Name size -Type Select -Label 'Size' -Required -LoadOptions {
                    $serverSizes | Where-Object Environment -EQ ([string]$EventData.Item.environment) |
                        ForEach-Object {
                            New-UDSelectOption -Value $_.Name `
                                -Name "$($_.Name) ($($_.Cpu) CPUs, $($_.MemoryGB) GB)"
                        }
                }
                # $Item is this entry: the other servers do not show the field
                New-UDSurveyField -Name window -Type Select -Label 'Maintenance window' -Required `
                    -Options $maintenanceWindows -SameLine -VisibleIf { $Item.environment -eq 'Production' }
            }
            #endregion
        } -OnValidateStep {
            # before the review opens: the browser cannot compare the names
            $ErrorActionPreference = 'Stop'
            . $orderData
            $wrong = @(Get-OrderKindError $EventData.Context)
            if ($wrong) { return $wrong }
            $problems = @(Get-OrderError (ConvertTo-ServerOrder $EventData.Context))
            if ($problems) { return $problems }
        } -OnFinish {
            $ErrorActionPreference = 'Stop'
            # what counts is checked here
            . $orderData
            $wrong = @(Get-OrderKindError $EventData.Context)
            if ($wrong) { return $wrong }
            $order = ConvertTo-ServerOrder $EventData.Context
            $problems = @(Get-OrderError $order)
            if ($problems) { return $problems }
            New-UDAlert -Severity success -Text "Requested for $($order.owner): $($order.servers.name -join ', ')."
            New-UDElement -Tag p -Content { 'One request per server, with the checked answers. The showcase sends them nowhere.' }
            foreach ($server in $order.servers) {
                New-UDElement -Tag pre -Attributes $codeBlock.Clone() -Content { $server | Select-Object -Property @{ Name = 'owner'; Expression = { $order.owner } }, * | ConvertTo-Json }
            }
        }
        # only for the showcase, leave it out of a copy
        New-UDElement -Tag div -Attributes $below.Clone() -Content {
            New-UDTypography -Variant h6 -Text 'The entry of a server in this form' -GutterBottom
            New-UDElement -Tag pre -Attributes $codeBlock.Clone() -Content { $orderEntry }
            New-UDElement -Tag p -Attributes $question.Clone() -Content { '$serverCount, $serverSizes and $maintenanceWindows are in Order.Data.ps1, $nameRule and $environments in Server.Data.ps1.' }
        }
        # only for the showcase, leave it out of a copy
        New-UDElement -Tag div -Attributes $below.Clone() -Content {
            New-UDTypography -Variant h6 -Text 'The check that finds a name twice' -GutterBottom
            New-UDElement -Tag pre -Attributes $codeBlock.Clone() -Content { $orderNames }
            New-UDElement -Tag p -Attributes $question.Clone() -Content { '$nameRule and $takenNames are in Server.Data.ps1.' }
        }
    }
}
