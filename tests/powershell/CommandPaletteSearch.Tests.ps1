#Requires -Version 7.4
# Pester tests for the searches of PowerShellUniversal.Component.CommandPalette: places, hits and the scripts PSU runs.

BeforeAll {
    . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
    $folder = Join-Path $PSScriptRoot '..' '..' 'modules' 'PowerShellUniversal.Component.CommandPalette'
    $script:module = Import-Module (Join-Path $folder 'PowerShellUniversal.Component.CommandPalette.psm1') -Force -PassThru
    & $script:module { $Script:AssetId = 'asset' }

    # a server that sends the start of an answer and then nothing more
    Add-Type -TypeDefinition @'
public static class HalfAnswer {
    public static void Send(System.Threading.Tasks.Task<System.Net.Sockets.TcpClient> client) {
        if (client.IsFaulted || client.IsCanceled) return;
        var bytes = System.Text.Encoding.ASCII.GetBytes("HTTP/1.1 200 OK\r\nContent-Type: text/plain\r\nContent-Length: 99\r\n\r\nhalf");
        client.Result.GetStream().Write(bytes, 0, bytes.Length);
        System.Threading.Thread.Sleep(8000);
        client.Result.Close();
    }
}
'@
    # what the server answers a window that searches, as PSU would run it
    function Search-Palette {
        param([scriptblock]$Search, [string]$Source = 'Servers', [string]$Window = 'w1', [string[]]$Roles, [hashtable]$Limit = @{})
        $limits = @{ MaxConcurrentSearches = 8; MaxSearchesPerSource = 4; SearchTimeout = 10; PageSize = 10 } + $Limit
        Invoke-UDCommandPaletteRequest -Key 'App/palette' -Source $Source -Window $Window -Roles $Roles -Search $Search @limits
    }
    function Invoke-Hit {
        param([string]$Run, [string]$Window = 'w1', [string[]]$Roles)
        Invoke-UDCommandPaletteRequest -Key 'App/palette' -Source 'Servers' -Window $Window -Roles $Roles -Run $Run
    }
}
AfterAll { Remove-Module $script:module -Force }

Describe 'The scripts PSU runs' {
    # Get-Variable hands the script PSU's list of roles in one piece, so the scripts themselves have to run here
    BeforeAll {
        function Invoke-Endpoint { param($Endpoint, [object]$Roles, [string]$User = 'anna', $EventData = [pscustomobject]@{ text = '>web' }) $ConnectionId = 'c1'; $null = $ConnectionId, $Roles, $User, $EventData; & ([scriptblock]::Create(($Endpoint.GetScriptBlock() -replace '(?m)^Import-Module .*$'))) }
        $Roles = @('Reader', 'Operator', 'Help', 'Desk')
        $null = $Roles
        $script:palette = New-UDCommandPalette -Id 'palette' -Items @(
            New-UDCommandItem -Text 'Restart' -Role 'Operator' -OnClick { 'restarted' }
        ) -Sources (New-UDCommandSource -Name 'Servers' -OnSearch {
                foreach ($role in 'Operator', 'Help Desk', 'Reader') { New-UDCommandItem -Text "for $role" -Role $role -OnClick { "ran $($EventData.Name)" } }
            })
    }
    It 'let a reader with several roles do what one of them allows' -ForEach @(
        @{ Roles = @('Reader', 'Operator'); Ran = 'restarted'; Hits = 'for Operator', 'for Reader' }
        @{ Roles = [System.Collections.Generic.List[string]]@('Operator', 'Reader'); Ran = 'restarted'; Hits = 'for Operator', 'for Reader' }
        @{ Roles = @('Operator'); Ran = 'restarted'; Hits = 'for Operator' }
        @{ Roles = @('Help', 'Desk'); Ran = $null; Hits = $null }
        @{ Roles = $null; Ran = $null; Hits = $null }
    ) {
        Invoke-Endpoint $script:palette.item0OnClick -Roles $Roles | Should -Be $Ran
        $answer = Invoke-Endpoint $script:palette.source0OnSearch -Roles $Roles
        @($answer.items).text | Should -Be $Hits
        foreach ($hit in $answer.items) {
            $hit.restricted | Should -BeTrue
            $chosen = [pscustomobject]@{ source = 'Servers'; run = $hit.run }
            Invoke-Endpoint $script:palette.onRun -Roles $Roles -EventData $chosen | Should -Be "ran $($hit.text)"
            Invoke-Endpoint $script:palette.onRun -Roles $Roles -User 'ben' -EventData $chosen | Should -Be 'expired'
            Invoke-Endpoint $script:palette.onRun -Roles 'Nobody', 'Else' -EventData $chosen | Should -Be 'expired'
        }
    }
    It 'keep all variables of a hit, also beside one named keys' {
        $palette = New-UDCommandPalette -Id 'palette' -Sources (New-UDCommandSource -Name 'Keys' -OnSearch {
                $keys = 'k1'; $server = 'web01'
                New-UDCommandItem -Text 'Restart' -OnClick { "$server with $keys" }
            })
        $run = (Invoke-Endpoint $palette.source0OnSearch).items[0].run
        Invoke-Endpoint $palette.onRun -EventData ([pscustomobject]@{ source = 'Keys'; run = $run }) | Should -Be 'web01 with k1'
    }
    It 'give up on a server that stops in the middle of its answer' {
        $port = ($listener = [System.Net.Sockets.TcpListener]::new([ipaddress]::Loopback, 0)).Server
        $listener.Start()
        try {
            $script:address = "http://127.0.0.1:$($port.LocalEndPoint.Port)/"
            $null = $listener.AcceptTcpClientAsync().ContinueWith([Action[System.Threading.Tasks.Task[System.Net.Sockets.TcpClient]]][System.Delegate]::CreateDelegate([Action[System.Threading.Tasks.Task[System.Net.Sockets.TcpClient]]], [HalfAnswer].GetMethod('Send')))
            $address = $script:address
            $slow = New-UDCommandPalette -Id 'palette' -SearchTimeout 1 -OnSearch { Invoke-RestMethod -Uri $address }
            $clock = [Diagnostics.Stopwatch]::StartNew()
            $answer = Invoke-Endpoint $slow.source0OnSearch 3>$null
            $answer.state | Should -Be 'failed'
            $clock.Elapsed.TotalSeconds | Should -BeLessThan 5
        }
        finally { $listener.Stop() }
    }
}

Describe 'A search on the server' {
    BeforeEach { & $script:module { [AppDomain]::CurrentDomain.SetData($Script:StateName, $null) } }
    It 'returns the hits with a number for each script, and runs the one that is asked for' {
        $answer = Search-Palette { foreach ($name in 'web01', 'web02') { New-UDCommandItem -Text $name -OnClick { "opened $name, $($EventData.Name)" } } }
        $answer.state | Should -Be 'done'
        $answer.items.text | Should -Be 'web01', 'web02'
        $answer | ConvertTo-Json -Depth 9 | Should -Not -Match 'opened'
        $hit = Invoke-Hit $answer.items[0].run
        $EventData = $hit.Event
        foreach ($one in $hit.Variables.Keys) { Set-Variable -Name $one -Value $hit.Variables[$one] }
        & ([scriptblock]::Create($hit.Script)) | Should -Be 'opened web01, web01'
    }
    It 'refuses a hit of an older search, and one of another window' {
        $old = (Search-Palette { New-UDCommandItem -Text 'web01' -OnClick { } }).items[0].run
        (Invoke-Hit $old -Window 'w2').Script | Should -BeNullOrEmpty
        $new = (Search-Palette { New-UDCommandItem -Text 'web02' -OnClick { } }).items[0].run
        (Invoke-Hit $old).Script | Should -BeNullOrEmpty
        (Invoke-Hit $new).Script | Should -Not -BeNullOrEmpty
        (Invoke-Hit ($new -replace '\d+$', [char]0x0660)).Script | Should -BeNullOrEmpty
    }
    It 'refuses a hit an hour later: <Name>' -ForEach @(@{ Name = 'nobody searched since'; Searches = $false }, @{ Name = 'the window searched another source since'; Searches = $true }) {
        $run = (Search-Palette { New-UDCommandItem -Text 'web01' -OnClick { } }).items[0].run
        & $script:module { Use-UDCommandState { param($State) foreach ($window in $State.Windows.Values) { $window.Sources['Servers'].Saved = [datetime]::UtcNow.AddMinutes(-61) } } }
        if ($Searches) { $null = Search-Palette -Source 'People' { New-UDCommandItem -Text 'Anna' -OnClick { } } }
        (Invoke-Hit $run).Script | Should -BeNullOrEmpty
    }
    It 'asks for the role of every group around a hit when it runs' {
        $answer = Search-Palette -Roles 'Operator', 'Helper' { New-UDCommandItem -Text 'Outer' -Role 'Operator' -Items { New-UDCommandItem -Text 'Inner' -Role 'Helper' -Items { New-UDCommandItem -Text 'Run' -OnClick { 'ran' } } } }
        $run = $answer.items[0].items[0].items[0].run
        $run | Should -Not -BeNullOrEmpty
        (Invoke-Hit $run -Roles 'Helper').Script | Should -BeNullOrEmpty
        (Invoke-Hit $run -Roles 'Operator').Script | Should -BeNullOrEmpty
        (Invoke-Hit $run -Roles 'Operator', 'Helper').Script | Should -Not -BeNullOrEmpty
    }
    It 'asks for the roles again when a hit runs' {
        $run = (Search-Palette -Roles 'Operator' { New-UDCommandItem -Text 'web01' -Role 'Operator' -OnClick { } }).items[0].run
        (Invoke-Hit $run -Roles 'Reader').Script | Should -BeNullOrEmpty
        (Invoke-Hit $run -Roles 'Operator').Script | Should -Not -BeNullOrEmpty
        (Search-Palette -Roles 'Reader' { New-UDCommandItem -Text 'web01' -Role 'Operator' }).items.Count | Should -Be 0
    }
    It 'keeps the total and the link to all to itself when a role hides hits' {
        $search = { New-UDCommandItem -Text 'web01' -Role 'Operator' | Out-UDCommandData -TotalCount 1 -Href '/servers' }
        $answer = Search-Palette -Roles 'Reader' $search
        $answer.Contains('totalCount') -or $answer.Contains('href') | Should -BeFalse
        (Search-Palette -Roles 'Operator' $search).totalCount | Should -Be 1
        # also beside a hit the reader may see
        $one = Search-Palette -Roles 'Reader' { New-UDCommandItem -Text 'web01' -Role 'Operator'; New-UDCommandItem -Text 'web02' | Out-UDCommandData -TotalCount 2 -Href '/servers' }
        $one.items.text | Should -Be 'web02'
        $one.Contains('totalCount') -or $one.Contains('href') | Should -BeFalse
        # no hit at all looks the same
        $none = Search-Palette -Roles 'Reader' { Out-UDCommandData -Data @() -TotalCount 0 -Href '/servers' }
        ($none.Keys | Sort-Object) -join ',' | Should -Be (($answer.Keys | Sort-Object) -join ',')
    }
    It 'passes on the total and the page with all hits, and cuts to -PageSize' {
        $answer = Search-Palette { 1..30 | ForEach-Object { New-UDCommandItem -Text "web$_" } | Out-UDCommandData -TotalCount 30 -Href '/servers' }
        $answer.items.Count | Should -Be 10
        $answer.totalCount | Should -Be 30
        $answer.href | Should -Be '/servers'
    }
    It 'says that a search failed, and keeps the reason in the log' {
        $answer = Search-Palette { throw 'the password is wrong' } 3>&1
        $state = $answer | Where-Object { $_ -is [hashtable] }
        $state.state | Should -Be 'failed'
        $state | ConvertTo-Json | Should -Not -Match 'password'
        "$answer" | Should -Match 'the password is wrong'
    }
    It 'turns a search away while all places are taken, and gives a place back when a search ends' {
        & $script:module {
            $runspace = [runspacefactory]::CreateRunspace(); $runspace.Open()
            $shell = [powershell]::Create(); $shell.Runspace = $runspace
            $null = $shell.AddScript('Start-Sleep -Seconds 30').BeginInvoke()
            $Script:busy = $shell
            Use-UDCommandState { param($State, $Runspace) $State.Speed['App/palette/Servers'] = 10; foreach ($n in 1..2) { $State.Running["x$n"] = @{ Source = 'App/palette/Servers'; Started = [Diagnostics.Stopwatch]::GetTimestamp(); Runspace = $Runspace; Logged = $false } } } $runspace
        }
        try {
            (Search-Palette { }).state | Should -Be 'done'
            & $script:module { Enter-UDCommandSearch -Source 'App/palette/Servers' -MaxConcurrentSearches 8 -MaxPerSource 2 -TimeoutSec 10 } | Should -BeNullOrEmpty
            & $script:module { Enter-UDCommandSearch -Source 'App/palette/Other' -MaxConcurrentSearches 2 -MaxPerSource 2 -TimeoutSec 10 } | Should -BeNullOrEmpty
        }
        finally { & $script:module { $Script:busy.Stop(); $Script:busy.Runspace.Close(); $Script:busy.Dispose() } }
        # the runspace is gone, so its places are free, although nobody gave them back
        & $script:module { Enter-UDCommandSearch -Source 'App/palette/Servers' -MaxConcurrentSearches 2 -MaxPerSource 2 -TimeoutSec 10 } | Should -Not -BeNullOrEmpty
    }
    It 'gives slow sources half of the places, and a quarter while fast ones are turned away' {
        & $script:module {
            $runspaces = foreach ($n in 1..3) { $one = [runspacefactory]::CreateRunspace(); $one.Open(); $one }
            $shells = foreach ($one in $runspaces) { $shell = [powershell]::Create(); $shell.Runspace = $one; $null = $shell.AddScript('Start-Sleep -Seconds 30').BeginInvoke(); $shell }
            try {
                $now = [Diagnostics.Stopwatch]::GetTimestamp()
                Use-UDCommandState { param($State, $Runspaces, $Now)
                    $State.Speed['Slow'] = 5000
                    foreach ($n in 0..2) { $State.Running["x$n"] = @{ Source = 'Slow'; Started = $Now; Runspace = $Runspaces[$n]; Logged = $false } }
                } $runspaces $now
                $limits = @{ MaxConcurrentSearches = 8; MaxPerSource = 8; TimeoutSec = 10 }
                $place = Enter-UDCommandSearch -Source 'Slow' @limits
                $place | Should -Not -BeNullOrEmpty
                Exit-UDCommandSearch -Place $place
                Use-UDCommandState { param($State) $State.Speed['Slow'] = 5000 }
                # a fast source finds no place
                Enter-UDCommandSearch -Source 'Fast' -MaxConcurrentSearches 3 -MaxPerSource 8 -TimeoutSec 10 | Should -BeNullOrEmpty
                Enter-UDCommandSearch -Source 'Slow' @limits | Should -BeNullOrEmpty
                Enter-UDCommandSearch -Source 'Fast' @limits | Should -Not -BeNullOrEmpty
            }
            finally { foreach ($shell in $shells) { $shell.Stop(); $shell.Runspace.Close(); $shell.Dispose() } }
        }
    }
    It 'decides who gets one of 8 places, at most 4 for a source: <Name>' -ForEach @(
        @{ Name = 'a free place'; State = @{ IsKnown = $true }; Free = $true }
        @{ Name = 'no place left'; State = @{ Running = 8; IsKnown = $true }; Free = $false }
        @{ Name = 'a source has its four'; State = @{ Running = 4; Mine = 4; IsKnown = $true }; Free = $false }
        @{ Name = 'a second place for a source nobody knows'; State = @{ Running = 1; Mine = 1 }; Free = $false }
        @{ Name = 'a further place while only two are left'; State = @{ Running = 6; Mine = 1; IsKnown = $true }; Free = $false }
        @{ Name = 'a first place while only two are left'; State = @{ Running = 6; IsKnown = $true }; Free = $true }
        @{ Name = 'a fifth slow search'; State = @{ Running = 4; Slow = 4; IsKnown = $true; IsSlow = $true }; Free = $false }
        @{ Name = 'a third slow search while quick ones wait'; State = @{ Running = 2; Slow = 2; IsKnown = $true; IsSlow = $true; IsCrowded = $true }; Free = $false }
        @{ Name = 'a slow source beside one that hangs four times'; State = @{ Running = 4; Hanging = 4; IsKnown = $true; IsSlow = $true }; Free = $true }
        @{ Name = 'a third slow search beside one that hangs four times'; State = @{ Running = 6; Hanging = 4; Slow = 2; IsKnown = $true; IsSlow = $true }; Free = $false }
    ) {
        & $script:module { param($State) Test-UDCommandPlace -Max 8 -MaxPerSource 4 @State } $State | Should -Be $Free
    }
    It 'asks .NET for as many more threads as there are places, once for all palettes' {
        & $script:module {
            $least = { $workers = $ports = 0; [System.Threading.ThreadPool]::GetMinThreads([ref]$workers, [ref]$ports); $workers }
            $before = & $least
            $state = Get-UDCommandState
            try {
                foreach ($count in 8, 8, 4) { Add-UDCommandThread -State $state -Count $count }
                & $least | Should -Be ($before + 8)
                Add-UDCommandThread -State $state -Count 10
                & $least | Should -Be ($before + 10)
            }
            finally { $null = [System.Threading.ThreadPool]::SetMinThreads($before, $before) }
        }
    }
    It 'leaves the threads alone with -NoThreadIncrease' {
        & $script:module {
            $least = { $workers = $ports = 0; [System.Threading.ThreadPool]::GetMinThreads([ref]$workers, [ref]$ports); $workers }
            Mock Add-UDCommandThread { }
            $before = & $least
            foreach ($leave in $true, $false) { Enter-UDCommandSearch -Source "threads $leave" -MaxConcurrentSearches 8 -MaxPerSource 4 -TimeoutSec 10 -NoThreadIncrease:$leave | Out-Null }
            & $least | Should -Be $before
        }
        Should -Invoke Add-UDCommandThread -ModuleName $script:module.Name -Times 1 -Exactly
    }
    It 'keeps places for the others when sources that were quick begin to hang' {
        & $script:module {
            $limits = @{ MaxConcurrentSearches = 8; MaxPerSource = 4; TimeoutSec = 10 }
            $shells = foreach ($n in 1..8) { $shell = [powershell]::Create([runspacefactory]::CreateRunspace()); $shell.Runspace.Open(); $null = $shell.AddScript('Start-Sleep -Seconds 30').BeginInvoke(); $shell }
            try {
                Use-UDCommandState { param($State) foreach ($name in 'A', 'B', 'C') { $State.Speed[$name] = 20 } }
                $taken = 0
                foreach ($source in 'A', 'A', 'A', 'A', 'A', 'B', 'B', 'B', 'B') {
                    $place = Enter-UDCommandSearch -Source $source @limits
                    # each search in a runspace of its own, as in PSU, for three seconds already
                    if ($place) { Use-UDCommandState { param($State, $Place, $Runspace, $Started) $State.Running[$Place].Runspace = $Runspace; $State.Running[$Place].Started = $Started } $place $shells[$taken].Runspace ([Diagnostics.Stopwatch]::GetTimestamp() - 3 * [Diagnostics.Stopwatch]::Frequency); $taken++ }
                }
                $taken | Should -BeLessThan 7
                Enter-UDCommandSearch -Source 'C' @limits | Should -Not -BeNullOrEmpty
                Enter-UDCommandSearch -Source 'A' @limits | Should -BeNullOrEmpty
            }
            finally { foreach ($shell in $shells) { $shell.Stop(); $shell.Runspace.Close(); $shell.Dispose() } }
        }
    }
    It 'lets a slow source go on beside one that hangs, and slow ones yield to a quick one that waits' {
        & $script:module {
            $limits = @{ MaxConcurrentSearches = 8; MaxPerSource = 4; TimeoutSec = 10 }
            $runspace = [runspacefactory]::CreateRunspace(); $runspace.Open()
            $shell = [powershell]::Create($runspace); $null = $shell.AddScript('Start-Sleep -Seconds 30').BeginInvoke()
            $fill = { param($State, $Runspace, $Source, $Seconds) foreach ($n in 1..4) { $State.Running["$Source$n"] = @{ Source = $Source; Started = [Diagnostics.Stopwatch]::GetTimestamp() - $Seconds * [Diagnostics.Stopwatch]::Frequency; Runspace = $Runspace; Logged = $true } } }
            try {
                Use-UDCommandState { param($State) $State.Speed['Slow'] = 1500; $State.Speed['Other'] = 5000; $State.Speed['Quick'] = 20 }
                Use-UDCommandState $fill $runspace 'Hangs' 60
                $place = Enter-UDCommandSearch -Source 'Slow' @limits
                $place | Should -Not -BeNullOrEmpty
                Use-UDCommandState { param($State) $State.Running.Clear() }
                Use-UDCommandState $fill $runspace 'Other' 0
                Use-UDCommandState { param($State, $Runspace) foreach ($n in 1, 2) { $State.Running["q$n"] = @{ Source = 'Quick'; Started = [Diagnostics.Stopwatch]::GetTimestamp(); Runspace = $Runspace; Logged = $false } } } $runspace
                Enter-UDCommandSearch -Source 'Quick' @limits | Should -BeNullOrEmpty
                Use-UDCommandState { param($State) $State.Running.Remove('Other1'); $State.Running.Remove('Other2') }
                Enter-UDCommandSearch -Source 'Other' @limits | Should -BeNullOrEmpty
                Enter-UDCommandSearch -Source 'Quick' @limits | Should -Not -BeNullOrEmpty
            }
            finally { $shell.Stop(); $runspace.Close(); $shell.Dispose() }
        }
    }
    It 'gives a source one place until it answered for the first time' {
        $limits = @{ MaxConcurrentSearches = 8; MaxPerSource = 4; TimeoutSec = 10 }
        & $script:module {
            param($limits)
            $runspace = [runspacefactory]::CreateRunspace(); $runspace.Open()
            $shell = [powershell]::Create(); $shell.Runspace = $runspace; $null = $shell.AddScript('Start-Sleep -Seconds 30').BeginInvoke()
            try {
                Use-UDCommandState { param($State, $Runspace) $State.Running['x'] = @{ Source = 'New'; Started = [Diagnostics.Stopwatch]::GetTimestamp(); Runspace = $Runspace; Logged = $false } } $runspace
                Enter-UDCommandSearch -Source 'New' @limits | Should -BeNullOrEmpty
                Use-UDCommandState { param($State) $State.Speed['New'] = 20 }
                Enter-UDCommandSearch -Source 'New' @limits | Should -Not -BeNullOrEmpty
            }
            finally { $shell.Stop(); $runspace.Close(); $shell.Dispose() }
        } $limits
    }
}
