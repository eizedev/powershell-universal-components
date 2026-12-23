#Requires -Version 7.4
# Pester tests for the page "Server order" of PowerShellUniversal.Component.Survey.Demo: an entry per server with
# its own list and condition, and a message at the field of the right entry.

Describe 'Survey demo module: the order of several servers' {
    BeforeAll { . (Join-Path $PSScriptRoot 'SurveyDemoPages.ps1') }
    AfterAll { Remove-SurveyDemoStub }

    It 'shows one request per server, with what each was asked' {
        $order = Get-OrderAnswer
        # only Production asks for it
        $order.servers[0].window = 'Saturday night'
        $shown = @(Send-Answer 'Server order' onFinish $order)
        $shown[0] | Should -Be 'success: Requested for team@example.com: srv-app07, srv-app08.'
        $requests = $shown[2..3] | ForEach-Object { $_ | ConvertFrom-Json }
        $shown | Should -HaveCount 4
        $requests.owner | Should -Be 'team@example.com', 'team@example.com'
        $requests.name | Should -Be 'srv-app07', 'srv-app08'
        $requests.size | Should -Be 'Small', 'Extra large'
        $requests[0].window | Should -Be $null
        $requests[1].window | Should -Be 'Sunday morning'
    }
    It 'offers the sizes of the environment of the same entry' {
        Get-ListValue 'Server order' size @{} @{ environment = 'Test' } | Should -Be 'Small', 'Medium'
        Get-ListValue 'Server order' size @{} @{ environment = 'Production' } | Should -Be 'Medium', 'Large', 'Extra large'
        Get-ListValue 'Server order' size @{} @{} | Should -BeNullOrEmpty
    }
    It 'refuses <Field> of the second server as <Value>, before the review and at the end' -ForEach @(
        @{ Field = 'name'; Value = 'srv-app07' }
        @{ Field = 'name'; Value = ' srv-app07 ' }
        @{ Field = 'name'; Value = 'srv-web01' }
        @{ Field = 'name'; Value = 'App 8' }
        @{ Field = 'name'; Value = $null }
        @{ Field = 'environment'; Value = 'Everywhere' }
        @{ Field = 'environment'; Value = $null }
        @{ Field = 'size'; Value = 'Small' }
        @{ Field = 'size'; Value = $null }
        @{ Field = 'window'; Value = 'Now' }
        @{ Field = 'window'; Value = $null }
    ) {
        $order = Get-OrderAnswer
        $order.servers[1].$Field = $Value
        foreach ($handler in 'onValidateStep', 'onFinish') {
            $shown = @(Send-Answer 'Server order' $handler $order)
            $shown | Should -HaveCount 1
            $shown[0] | Should -BeLike "servers``[1``].$($Field): *"
        }
    }
    It 'names the first server with the same name, for each later one' {
        $order = Get-OrderAnswer
        $order.servers += @{ name = 'srv-app08'; environment = 'Test'; size = 'Small' }, @{ name = 'srv-app08'; environment = 'Test'; size = 'Small' }
        Send-Answer 'Server order' onFinish $order | Should -Be @(2, 3 | ForEach-Object { "servers[$_].name: Server 2 has the same name. Choose another one." })
    }
    It 'takes one to five servers, and an email address' {
        $order = Get-OrderAnswer
        $order.servers = @($order.servers[0])
        (Send-Answer 'Server order' onFinish $order)[0] | Should -BeLike 'success:*'
        $order.owner = 'nobody'
        Send-Answer 'Server order' onFinish $order | Should -BeLike 'owner: *'
        $order = Get-OrderAnswer
        foreach ($servers in @(), $null, @(1..6 | ForEach-Object { @{ name = "srv-app1$_"; environment = 'Test'; size = 'Small' } }), 'srv-app07', @($order.servers[0], 'srv-app08')) {
            $order.servers = $servers
            Send-Answer 'Server order' onFinish $order | Should -BeLike 'servers: *'
        }
    }
    It 'shows the lines of an entry and of the check of the names, as they run' {
        $orderEntry | Should -Match '^New-UDSurveyGroup -Name servers'
        $orderEntry | Should -Match '\$EventData\.Item\.environment'
        $orderEntry | Should -Match '\n\}$'
        $orderNames | Should -Match '^function Get-OrderNameError'
    }
}
