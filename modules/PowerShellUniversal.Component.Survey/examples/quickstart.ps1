# Quick start: a request for a virtual machine whose lists follow the answers before them, with
# generated data. Deploy as an app's script.
$zones = @{ Berlin = 'North', 'South'; Paris = @('Main'); Lab = @() }
function Get-MachineCluster([string]$Site, [string]$Zone) {
    # the answers come from the browser: only a site and a zone that exist give a list
    if ($Site -notin $zones.Keys -or ($zones[$Site] -and $Zone -notin $zones[$Site])) { return }
    $place = $zones[$Site] ? "$Site $Zone" : $Site
    "$place A", "$place B"
}
New-UDApp -Title 'New machine' -Content {
    New-UDSurvey -Id 'machine' -Review -FinishText 'Request machine' -Content {
        New-UDSurveyStep -Name place -Label 'Place' -Content {
            New-UDSurveyField -Name site -Type Select -Label 'Site' -Required -Options ($zones.Keys | Sort-Object)
            # the lab has no zones: the field disappears, and the cluster list loads without it
            New-UDSurveyField -Name zone -Type Radio -Label 'Zone' -Required -HideWhenEmpty -LoadOptions { $zones[$EventData.Context.site] }
            New-UDSurveyField -Name cluster -Type Select -Label 'Cluster' -Required -LoadOptions { Get-MachineCluster -Site $EventData.Context.site -Zone $EventData.Context.zone }
        }
        New-UDSurveyStep -Name machine -Label 'Machine' -Content {
            New-UDSurveyField -Name name -Label 'Name' -Required -Pattern '^[a-z][a-z0-9-]{2,14}$' -PatternMessage '3 to 15 small letters, digits and hyphens.'
            New-UDSurveyField -Name cpu -Type Number -Label 'CPUs' -Value 2 -Minimum 1 -Maximum 16
            New-UDSurveyField -Name memory -Type Number -Label 'Memory (GB)' -Value 8 -Minimum 1 -Maximum 128 -SameLine
            New-UDSurveyField -Name backup -Type Switch -Label 'Backup'
            New-UDSurveyField -Name keep -Type Number -Label 'Keep backups (days)' -Value 30 -VisibleIf { $Context.backup }
        }
    } -OnFinish {
        $answers = $EventData.Context
        # check here what has to be true, also what the form has checked already; as text, since the browser may send a list
        [string]$name, [string]$cluster = $answers.name, $answers.cluster
        if ($cluster -notin (Get-MachineCluster -Site $answers.site -Zone $answers.zone)) { return New-UDSurveyError -Field cluster -Message 'Choose a cluster of the list.' }
        if ($name -notmatch '^[a-z][a-z0-9-]{2,14}$') { return New-UDSurveyError -Field name -Message '3 to 15 small letters, digits and hyphens.' }
        if ($name -in 'web01', 'sql01') { return New-UDSurveyError -Field name -Message 'This name is taken.' }
        New-UDAlert -Severity success -Text "Requested $name on $cluster."
    }
}
