#Requires -Version 7.4
# What the tests of a store of New-UDPivotTemplateStore share: dot-source it in BeforeAll. It imports the
# module and sets $script:call (one call of a block) and $script:manyReaders (many readers), each in
# another runspace than the store's, as in PSU.
. (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
$script:path = (Resolve-Path (Join-Path $PSScriptRoot '..' '..' 'modules' 'PowerShellUniversal.Component.Pivot' 'PowerShellUniversal.Component.Pivot.psm1')).Path
$script:module = Import-Module $script:path -Force -PassThru
& $script:module { $Script:AssetId = 'asset-under-test' }
$script:view = @{ rows = @('Team'); values = @(@{ field = 'Hours'; agg = 'sum' }) }
# what one call of a block returns, as the module calls it; in another runspace than the store's
$script:call = {
    param($Store, [string]$Name = 'Get', [hashtable]$Request = @{ User = 'alex' })
    $shell = [powershell]::Create()
    try {
        $null = $shell.AddScript({
                param($Path, $Store, $Name, $Request)
                & (Import-Module $Path -PassThru) { param($s, $n, $r) Invoke-UDPivotStoreBlock -Store $s -Name $n -Request $r } $Store $Name ([pscustomobject]$Request)
            }).AddArgument($script:path).AddArgument($Store).AddArgument($Name).AddArgument($Request)
        $result = $shell.Invoke()
        if ($shell.Streams.Error.Count) { throw $shell.Streams.Error[0] }
        $result
    }
    finally { $shell.Dispose() }
}
# readers who save, list, publish and delete views of their own; returns what went wrong.
# At the end nothing is stored.
$script:manyReaders = {
    param($Store, [int]$Readers = 12, [int]$Rounds = 6)
    $pool = [runspacefactory]::CreateRunspacePool($Readers, $Readers)
    $pool.Open()
    $start = [System.Threading.ManualResetEventSlim]::new($false)
    $jobs = foreach ($reader in 1..$Readers) {
        $shell = [powershell]::Create()
        $shell.RunspacePool = $pool
        $null = $shell.AddScript({
                param($Path, $Store, $User, $Rounds, $Start, $View)
                $module = Import-Module $Path -PassThru
                $Start.Wait()
                $same = @{ Store = $Store; View = $View; UserName = $User; SourceId = 'tickets' }
                $do = { param($Action, $Scope) & $module { param($a) Invoke-UDPivotTemplateStore @a } ($same + @{ Action = $Action; Scope = $Scope; Name = "$Scope view of $User" }) }
                foreach ($round in 1..$Rounds) {
                    try {
                        foreach ($scope in 'user', 'shared') {
                            $own = "$scope view of $User"
                            & $do $(if ($scope -eq 'user') { 'Save' } else { 'Publish' }) $scope
                            $names = @(& $do List $scope | ForEach-Object Name)
                            if ($own -notin $names) { "lost: $User does not see the $scope view" }
                            # everyone lists the shared views of all, but only their own of the others
                            foreach ($name in $names) { if ($name -ne $own -and ($scope -eq 'user' -or $name -notlike 'shared view of user*')) { "unexpected: $User reads $name" } }
                            & $do Delete $scope
                            if ($own -in @(& $do List $scope | ForEach-Object Name)) { "kept: $User still sees the $scope view" }
                        }
                    }
                    catch { "failed: $($_.Exception.Message)" }
                }
            }).AddArgument($script:path).AddArgument($Store).AddArgument("user$reader").AddArgument($Rounds).AddArgument($start).AddArgument($script:view)
        [pscustomobject]@{ Shell = $shell; Handle = $shell.BeginInvoke() }
    }
    $start.Set()
    $end = [datetime]::UtcNow.AddSeconds(60)
    foreach ($job in $jobs) {
        $left = [math]::Max(0, ($end - [datetime]::UtcNow).TotalMilliseconds)
        if ($job.Handle.AsyncWaitHandle.WaitOne([int]$left)) { $job.Shell.EndInvoke($job.Handle); $job.Shell.Dispose() } else { 'failed: a reader hangs' }
    }
}
