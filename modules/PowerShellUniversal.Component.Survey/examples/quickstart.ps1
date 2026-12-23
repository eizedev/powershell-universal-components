# Quick start: a request for a virtual machine whose lists follow the answers before them, with
# generated data. Deploy as an app's script.
New-UDApp -Title 'New machine' -Content {
    New-UDSurvey -Id 'machine' -Review -FinishText 'Request machine' -Content {
        New-UDSurveyStep -Name place -Label 'Place' -Content {
            New-UDSurveyField -Name site -Type Select -Label 'Site' -Required -Options 'Berlin', 'Paris', 'Lab'
            # the lab has no zones: the field disappears, and the cluster list loads without it
            New-UDSurveyField -Name zone -Type Radio -Label 'Zone' -Required -HideWhenEmpty -LoadOptions {
                switch ($EventData.Context.site) {
                    'Berlin' { 'North', 'South' }
                    'Paris' { 'Main' }
                }
            }
            New-UDSurveyField -Name cluster -Type Select -Label 'Cluster' -Required -LoadOptions {
                $place = @($EventData.Context.site, $EventData.Context.zone) -ne $null -join ' '
                "$place A", "$place B"
            }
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
        # the answers come from the browser: check here what has to be true
        if ($answers.name -in 'web01', 'sql01') { return New-UDSurveyError -Field name -Message 'This name is taken.' }
        New-UDAlert -Severity success -Text "Requested $($answers.name) on $($answers.cluster)."
    }
}
