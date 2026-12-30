#Requires -Version 7.4
# Pester tests for a template store used from several runspaces, as PSU does: the calls of a store of
# New-UDPivotTemplateStore run one at a time, and a new store of either kind is known in each runspace.

BeforeAll {
    . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
    $script:path = (Resolve-Path (Join-Path $PSScriptRoot '..' '..' 'modules' 'PowerShellUniversal.Component.Pivot' 'PowerShellUniversal.Component.Pivot.psm1')).Path
    $script:module = Import-Module $script:path -Force -PassThru
    # a store as an app writes one: values from outside, a function, variables in the blocks
    $script:rows = [System.Collections.Concurrent.ConcurrentDictionary[string, string]]::new()
    $rows = $script:rows
    $bucket = 'views'
    function Get-StoreKey { param($Request) $scope = $Request.Scope; $user = $Request.UserKey; Start-Sleep -Milliseconds 3; "$bucket/$scope/$user/" }
    $script:store = New-UDPivotTemplateStore -Get {
        param($Request)
        $prefix = Get-StoreKey $Request
        foreach ($key in $rows.Keys) { if ($key.StartsWith($prefix)) { [pscustomobject]@{ FileName = $key.Substring($prefix.Length); Json = $rows[$key] } } }
    } -Save { param($Request) $prefix = Get-StoreKey $Request; $rows[$prefix + $Request.FileName] = $Request.Json } -Delete {
        param($Request)
        $old = $null
        $prefix = Get-StoreKey $Request
        $null = $rows.TryRemove($prefix + $Request.FileName, [ref]$old)
    }
}

Describe 'The calls of a store of the app''s own' {
    It 'saves, lists, publishes and deletes from several runspaces' {
        $path = $script:path
        $store = $script:store
        $wrong = 1..8 | ForEach-Object -ThrottleLimit 8 -Parallel {
            $module = Import-Module $using:path -PassThru
            $user = "user$_"
            $same = @{ Store = $using:store; UserName = $user; SourceId = 'tickets'; View = @{ rows = @('Team') } }
            $run = { param($Action, $Scope) & $module { param($a) Invoke-UDPivotTemplateStore @a } ($same + @{ Action = $Action; Scope = $Scope; Name = "$Scope of $user" }) }
            foreach ($round in 1..4) {
                try {
                    & $run Save user
                    & $run Publish shared
                    $own = @(& $run List user).Name -join ', '
                    if ($own -ne "user of $user") { "$user lists: $own" }
                    if ("shared of $user" -notin @(& $run List shared).Name) { "$user misses the shared view" }
                    & $run Delete user
                    & $run Delete shared
                }
                catch { "${user}: $($_.Exception.Message)" }
            }
        }
        $wrong | Should -BeNullOrEmpty
        $script:rows.Count | Should -Be 0
    }

    It 'a call that gets no turn says so; a report''s list answers busy at once, also of a folder' {
        $lists = & $script:module { $Script:MaxFolderLists; $Script:MaxFolderLists = 1 }
        $files = New-UDPivotFileTemplateStore -Path (Join-Path $TestDrive 'views')
        $timeout = & $script:module { $Script:StoreLockTimeoutSec; $Script:StoreLockTimeoutSec = 0.2 }
        $held = [System.Threading.ManualResetEventSlim]::new($false)
        $done = [System.Threading.ManualResetEventSlim]::new($false)
        $shell = [powershell]::Create()
        try {
            foreach ($v in @{ Path = $script:path; Held = $held; Done = $done; Folder = $files.Path }.GetEnumerator()) { $shell.Runspace.SessionStateProxy.SetVariable($v.Key, $v.Value) }
            $null = $shell.AddScript({
                    $hold = { $Held.Set(); $Done.Wait(10000) }
                    $lock = { Invoke-UDPivotStoreLock -Name $args[0] -ScriptBlock $args[1] }
                    $module = Import-Module $Path -PassThru
                    & $module $lock 'custom store' { & $module $lock "list 0 of $Folder" $hold }
                })
            $call = $shell.BeginInvoke()
            $held.Wait(10000) | Should -BeTrue
            foreach ($action in 'List', 'Save') {
                { & $script:module { param($s, $a) Invoke-UDPivotTemplateStore -Store $s -Action $a -Scope user -UserName 'alex' -Name 'Mine' -View @{ rows = @('Team') } } $script:store $action } | Should -Throw '*busy; try again*'
            }
            & $script:module { $Script:StoreLockTimeoutSec = 15 }
            $clock = [System.Diagnostics.Stopwatch]::StartNew()
            foreach ($store in $script:store, $files) {
                $answer = & $script:module { param($s) Get-UDPivotStoreView -Store $s -UserName 'alex' -SourceId 'tickets' } $store
                $answer.Keys | Should -Be @('busy')
            }
            $clock.Elapsed.TotalSeconds | Should -BeLessThan 5
        }
        finally {
            $done.Set()
            if ($call) { $null = $shell.EndInvoke($call) }
            $shell.Dispose()
            & $script:module { param($t, $l) $Script:StoreLockTimeoutSec = $t; $Script:MaxFolderLists = $l } $timeout $lists
        }
    }
}

Describe 'A store read from several runspaces' {
    It 'a new store is known in every runspace, also when several read it first at the same moment' {
        $path = $script:path
        $threads = 8
        $rounds = 300
        $stores = @(foreach ($round in 1..$rounds) {
                if ($round % 2) { New-UDPivotFileTemplateStore -Path (Join-Path $TestDrive 'first') }
                else { New-UDPivotTemplateStore -Get { } -Save { } -Delete { } }
            })
        $start = [System.Threading.Barrier]::new($threads)
        try {
            $known = 1..$threads | ForEach-Object -ThrottleLimit $threads -Parallel {
                $module = Import-Module $using:path -PassThru
                $stores = $using:stores
                $start = $using:start
                & $module {
                    param($stores, $start)
                    foreach ($store in $stores) {
                        if (-not $start.SignalAndWait(60000)) { throw 'The runspaces did not start together.' }
                        Test-UDPivotTemplateStore -Store $store
                    }
                } $stores $start
            }
        }
        finally { $start.Dispose() }
        # one answer for each read, so a runspace that failed is no success
        $known | Should -HaveCount ($threads * $rounds)
        $known | Should -Not -Contain $false
    }
}
