#Requires -Version 7.4
# Pester tests for what the script blocks of New-UDPivotTemplateStore change in objects of the app: a copy
# for the call or an object all readers share, and what making the store says about it.
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSReviewUnusedParameter', '', Justification = 'The script blocks under test find the parameters by name')]
param()

BeforeAll { . (Join-Path $PSScriptRoot 'PivotStoreSetup.ps1') }

Describe 'What a script block of a custom store changes in the app' {
    BeforeAll { $script:none = @{ Save = { }; Delete = { } } }

    It 'a table or list with a script block is copied for a call, and a store whose code changes one says so' {
        $table = @{ run = { 1 }; count = 0; cache = @{} }; $list = [System.Collections.Generic.List[object]]@({ 1 }, 2); $plain = @{ count = 0 }
        foreach ($get in { $table.count = 1 }, { $table['count']++ }, { $list.Add(3) }, { $table.Remove('count') }) {
            $store = New-UDPivotTemplateStore @script:none -Get $get -WarningVariable warned -WarningAction SilentlyContinue
            "$warned" | Should -Match 'work on|works on' -Because "$get"
            $null = & $script:call $store
        }
        $table.count, $list.Count | Should -Be @(0, 2)
        # what holds no script block stays the app's own: readers share it, and making the store says so
        $store = New-UDPivotTemplateStore @script:none -Get { $plain.count = 5; $table.cache['k'] = 6; $table.cache.Add('l', 7) } -WarningVariable warned -WarningAction SilentlyContinue
        "$warned" | Should -Match 'write to \$plain, which all readers share'
        $null = & $script:call $store
        $plain.count, $table.cache.k, $table.cache.l | Should -Be @(5, 6, 7)
    }

    It 'a write straight into what all calls share is said, not one into what is made for it' {
        . ([scriptblock]::Create('class PivotStoreShared { static [string]$Who; static [hashtable]$Table = @{}; static [object]$Safe = [System.Collections.Concurrent.ConcurrentDictionary[string, string]]::new(); [string]$Name }
[NoRunspaceAffinity()] class PivotStoreRepository { [void] Remove([string]$Name) { } }
$object = [PivotStoreShared]::new(); $repository = [PivotStoreRepository]::new()
$static = { [PivotStoreShared]::Who = 1 }, { [PivotStoreShared]::Table.who = 1 }, { [PivotStoreShared]::Table.Add(1, 2) }, { $object.Name = 1 }
$fine = { [PivotStoreShared]::Safe["k"] = 1; [PivotStoreShared]::Who }'))
        $keyed = @{ IsSynchronized = $true }; $table = @{ state = @{}; count = 0 }; $list = [System.Collections.Generic.List[string]]::new(); $queue = [System.Collections.Queue]::new(); $set = [System.Collections.Generic.HashSet[string]]::new(); $item = [pscustomobject]@{ a = 1 }
        $values = [System.Collections.Specialized.NameValueCollection]::new(); $linked = [System.Collections.Generic.LinkedList[string]]::new(); $sorted = [System.Collections.SortedList]::new(); $text = [System.Text.StringBuilder]::new(); $uri = [System.UriBuilder]::new()
        $fixed = [System.Collections.Immutable.ImmutableList[string]]::Empty; $made = $fixed.ToBuilder(); $http = [System.Net.Http.HttpClient]::new(); $name = 'a b'; $since = [datetime]'2026-01-01'
        $safe = [System.Collections.Concurrent.ConcurrentDictionary[string, object]]::new(); $sync = [hashtable]::Synchronized(@{ state = @{} })
        foreach ($get in @({ $table.user = 1 }, { $table['user'] = 1 }, { $table[$x] = 1 }, { $table.count++ }, { $keyed.a = 1 }, { $table.Remove('a') }, { $list.Add('a') }, { $list[0] = 'a' }, { $list.Insert(0, 'a') }, { $queue.Enqueue(1) }, { $set.UnionWith($x) }, { $item.a = 2 }, { $values.Set('a', 'b') },
                { $linked.AddBefore($x, 'a') }, { $sorted.SetByIndex(0, 1) }, { $text.Append('a') }, { $text.Replace('a', 'b') }, { $uri.Query = 1 }, { $made.Add('a') }) + $static) {
            $null = New-UDPivotTemplateStore @script:none -Get $get -WarningVariable warned -WarningAction SilentlyContinue
            "$warned" | Should -Match 'which all readers share' -Because "$get"
        }
        foreach ($get in $fine, { $safe['k'] = 1; $safe.TryAdd('a', 'b'); $sync.k = 1; $sync['k'] = 1; $fixed.Add('a') }, { $table.state; $table.ContainsKey('a'); $uri.Query; $http.CancelPendingRequests() },
            { $name.Replace('a', 'b'); $name.Remove(1); $name.Insert(0, 'x'); $since.AddDays(1); $table.name.Trim().Remove(1); $table[$x].Replace('a', 'b'); $table.Clone().Add('a', 1); $list.FindAll({ 1 }).Sort() },
            { $repository.Remove('a') },
            # further inside only the call knows what is there: the docs say so
            { $table.state.user = 1; $safe[$x].user = 1; $sync.state.user = 1; $table.state.Add('a', 1) }) {
            $null = New-UDPivotTemplateStore @script:none -Get $get -WarningVariable warned
            $warned | Should -BeNullOrEmpty -Because "$get"
        }
    }
}
