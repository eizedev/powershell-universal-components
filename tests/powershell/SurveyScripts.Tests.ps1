#Requires -Version 7.4
# Pester tests for the scripts of a form: how New-UDSurvey registers them with PSU and what a list script
# answers. The commands themselves: Survey.Tests.ps1.

BeforeAll {
    . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
    $module = Import-Module (Join-Path $PSScriptRoot '..' '..' 'modules' 'PowerShellUniversal.Component.Survey' 'PowerShellUniversal.Component.Survey.psm1') -Force -PassThru
    & $module { $Script:AssetId = 'asset-under-test' }
}

Describe 'The scripts of New-UDSurvey' {
    It 'registers the event scripts and one script per list, with what each list depends on' {
        $s = New-UDSurvey -Id v -OnFinish { 1 } -OnValidateStep { 2 } -Content {
            New-UDSurveyStep -Label 'vCenter' -Content { New-UDSurveyField -Name vcenter -Type Select -Options a, b }
            New-UDSurveyStep -Label 'Cluster' -Content {
                New-UDSurveyField -Name cluster -Type Select -LoadOptions { Get-Cluster $EventData.Context.VCENTER }
                New-UDSurveyGroup -Name disks -Repeat -Content {
                    New-UDSurveyField -Name kind
                    New-UDSurveyField -Name store -Type Select -LoadOptions { Get-Store $EventData.Item.kind $EventData.Context['cluster'] }
                }
            }
        }
        $s.onFinish.RegisteredId | Should -Be 'v-onFinish'
        $s.onValidateStep.RegisteredId | Should -Be 'v-onValidateStep'
        $s.ContainsKey('onStepChange') | Should -BeFalse
        $lists = @($s.lists | ConvertFrom-Json)
        $cluster = $lists | Where-Object field -EQ 'cluster'
        $cluster.dependsOn | Should -Be 'vcenter'
        $s[$cluster.prop].RegisteredId | Should -Be "v-$($cluster.prop)"
        $store = $lists | Where-Object field -EQ 'store'
        $store.group | Should -Be 'disks'
        $store.dependsOn | Should -Be 'cluster'
        $store.itemDependsOn | Should -Be 'kind'
    }
    It 'gives the scripts of a form ids that fit into an address, whatever its -Id is' {
        $ids = 'order', '9-order', 'a#b', 'a_23_b', 'a b', 'a/b', 'a?b', 'a%23b', 'a:b.c', "a$([char]0xF6)"
        $registered = foreach ($id in $ids) {
            $s = New-UDSurvey -Id $id -OnFinish { 1 } -Content { New-UDSurveyField -Name a -Type Select -LoadOptions { 'x' } }
            $s.id | Should -BeExactly $id
            $s.loadOptions0.RegisteredId | Should -Match '^[\w.-]+-loadOptions0$'
            $s.loadOptions0.RegisteredId | Should -Not -Match '[^\x00-\x7F]'
            $s.onFinish.RegisteredId
        }
        @($registered | Select-Object -Unique).Count | Should -Be $ids.Count
        $registered | Should -Not -Match '[^A-Za-z0-9_.-]'
    }
    It 'gives the browser only what commands return from -OnFinish, no text and no object read from elsewhere' {
        $s = New-UDSurvey -Id v -Content { New-UDSurveyField -Name a } -OnFinish {
            '{"type":"rawHtml","markup":"x"}'
            '{"type":"rawHtml","markup":"x"}' | ConvertFrom-Json
            '[[{"type":"rawHtml","markup":"x"}]]' | ConvertFrom-Json -NoEnumerate
            , @(, @([pscustomobject]@{ type = 'rawHtml' }, 'text', 1, $null))
            $table = [System.Data.DataTable]::new()
            $null = $table.Columns.Add('type')
            $null = $table.Rows.Add('rawHtml')
            $table
            , $table
            , $table.Rows
            $table.Rows[0]
            New-UDSurveyError -Message $EventData.Context.a
            , @(, [System.Collections.Generic.List[object]]@(@{ type = 'rawHtml'; markup = 'inner' }))
            [UniversalDashboard.Models.Basics.Element]@{ Tag = 'p' }
            return @{ type = 'rawHtml'; markup = 'own' }
        }
        $EventData = [pscustomobject]@{ Context = [pscustomobject]@{ a = 'No' } }
        $given = @(& $s.onFinish.ScriptBlock)
        $given.type | Should -Be 'ud-survey-error', 'rawHtml', 'element', 'rawHtml'
        $given[0].message | Should -Be 'No'
        $given[1].markup | Should -Be 'inner'
        $given[2].Tag | Should -Be 'p' -Because 'New-UDElement returns an object of PSU'
        $given[3].markup | Should -Be 'own'
        $failing = New-UDSurvey -Id v -Content { New-UDSurveyField -Name a } -OnFinish { throw 'gone' }
        { & $failing.onFinish.ScriptBlock } | Should -Throw 'gone'
        $endpoint = [Endpoint]::new({ param($first) @{ type = 'element'; content = $first } })
        $endpoint.ArgumentList = 'one', 'two'
        $asked = New-UDSurvey -Id v -Content { New-UDSurveyField -Name a } -OnFinish $endpoint
        $asked.onFinish.ArgumentList | Should -Be 'one', 'two'
        $arguments = $asked.onFinish.ArgumentList
        (& $asked.onFinish.ScriptBlock @arguments).content | Should -Be 'one'
    }
    It 'answers a list script with JSON text: rows, plain values, dates and nothing' {
        $s = New-UDSurvey -Id v -Content {
            New-UDSurveyField -Name a -Type Select -ValueProperty Id -LabelProperty Name -LoadOptions { [pscustomobject]@{ Id = 1; Name = 'One' }; [pscustomobject]@{ Id = 2; Name = 'Two' } }
            New-UDSurveyField -Name b -Type Select -LoadOptions { }
            New-UDSurveyField -Name c -Type Select -LoadOptions { 'x' }
            New-UDSurveyField -Name d -Type Select -LoadOptions { Write-Error 'gone' }
            New-UDSurveyField -Name e -Type Select -LoadOptions { 'x', 'constructor' }
            New-UDSurveyField -Name f -Type Select -ValueProperty Id -LabelProperty Name -LoadOptions { [pscustomobject]@{ Id = 'prototype|a'; Name = 'P' }; [pscustomobject]@{ Id = 2; Name = 'prototype' } }
        }
        $answer = @{}
        foreach ($list in $s.lists | ConvertFrom-Json) { $answer[$list.field] = $s[$list.prop].ScriptBlock }
        & $answer.a | Should -Be '[{"value":1,"text":"One"},{"value":2,"text":"Two"}]'
        & $answer.b | Should -Be '[]'
        & $answer.c | Should -Be '["x"]'
        { & $answer.d } | Should -Throw 'gone'
        & $answer.e | Should -Be '["x"]' -Because 'one row does not take the list with it, also without a log'
        function Write-PSULog { param($Message, $Level, $Feature) $logged.Add("$Level $Feature $Message") }
        $logged = [Collections.Generic.List[string]]::new()
        & $answer.d | Should -Be '{"type":"error","errorRecords":[]}' -Because 'the reader gets no text of the server'
        $logged | Should -Be 'Error App New-UDSurvey v, list of d: gone'
        $logged.Clear()
        & $answer.f | Should -Be '[{"value":2,"text":"prototype"}]'
        $logged | Should -Be 'Warning App New-UDSurvey v, list of f: leaves out 1 options with the value __proto__, constructor or prototype'
        $logged.Clear()
        $null = & $answer.a
        $logged | Should -BeNullOrEmpty
    }
    It 'gives a list script $EventData as one object, also where PSU hands it over in a collection' {
        $s = New-UDSurvey -Id v -Content {
            New-UDSurveyGroup -Name disks -Repeat -Content {
                New-UDSurveyField -Name size -Type Number
                New-UDSurveyField -Name store -Type Select -LoadOptions { "size $($EventData.Item.size)" }
            }
        }
        $data = '{"Context":{},"Item":{"size":2000}}' | ConvertFrom-Json
        foreach ($EventData in $data, [System.Collections.ObjectModel.Collection[psobject]]@($data)) { & $s.loadOptions0.ScriptBlock | Should -Be '["size 2000"]' }
    }
    It 'keeps quotes of names out of the code of a list script' {
        $s = New-UDSurvey -Id "it's" -Content { New-UDSurveyField -Name a -Type Select -ValueProperty "x'y" -LabelProperty "l$([char]0x2019)m" -LoadOptions { [pscustomobject]@{ "x'y" = 1; "l$([char]0x2019)m" = 'One' } } }
        & $s.loadOptions0.ScriptBlock | Should -Be '[{"value":1,"text":"One"}]'
    }
}
