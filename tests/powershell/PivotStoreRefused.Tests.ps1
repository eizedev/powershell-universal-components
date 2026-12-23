#Requires -Version 7.4
# Pester tests for what New-UDPivotTemplateStore refuses, because a copy of the script blocks would not do
# what the app's own blocks do.
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSAvoidGlobalVars', '', Justification = 'Whether a block finds a $global: variable of the app is what is tested')]
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSReviewUnusedParameter', '', Justification = 'The script blocks under test find the parameters by name')]
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '', Justification = 'They make a store object, nothing else')]
param()

BeforeAll { . (Join-Path $PSScriptRoot 'PivotStoreSetup.ps1') }

Describe 'What a custom store refuses when it is made' {
    BeforeAll { $script:none = @{ Save = { }; Delete = { } } }

    It 'on a page, a variable PSU sets for its reader; one of the app or the code itself is fine' {
        # as PSU sets up the runspace of a page
        $reader = 'PageId', 'User', 'Roles', 'Headers', 'SessionId'
        foreach ($name in $reader) { Set-Variable -Name $name -Value "of the reader: $name" -Scope Global }
        try {
            foreach ($get in { $User }, { $script:roles }, { "for $($Headers.Host)" }, { $global:SessionId }) {
                { New-UDPivotTemplateStore @script:none -Get $get } | Should -Throw '*$Request.User*' -Because "$get"
            }
            $headers = @{ Accept = 'of the app' }
            $store = New-UDPivotTemplateStore @script:none -Get { param($Request, $SessionId = 'default') $headers.Accept; $user = $Request.User; $user; $SessionId }
            & $script:call $store | Should -Be @('of the app', 'alex', 'default')
            # a name another block sets, or one that this block calls, is still the reader's here
            { New-UDPivotTemplateStore -Get { "owner=$User" } -Save { $user = 'x'; $user } -Delete { } } | Should -Throw '*$Request.User*'
            $helper = { $user = 'x'; $user }
            function Get-PivotStoreOwner { "[$User]" }
            { New-UDPivotTemplateStore -Get { $User = 'x'; $null = $User; Get-PivotStoreOwner } -Save { Get-PivotStoreOwner } -Delete { } } | Should -Throw '*$Request.User*'
            { New-UDPivotTemplateStore -Get { $User = 'x'; $null = $User; Get-PivotStoreOwner } -Save { $User = 'y'; $null = $User; Get-PivotStoreOwner } -Delete { } } | Should -Not -Throw
            { New-UDPivotTemplateStore @script:none -Get { & $helper; $User } } | Should -Throw '*$Request.User*'
        }
        finally { foreach ($name in $reader) { Remove-Variable -Name $name -Scope Global -ErrorAction Ignore } }
    }

    It 'no script block in an object that cannot be copied' {
        $block = { 1 }
        $shared = [System.Collections.Concurrent.ConcurrentDictionary[string, object]]::new(); $shared['run'] = $block
        $locked = [hashtable]::Synchronized(@{ run = $block })
        $net = [System.Uri]::new('https://example.org') | Add-Member -MemberType NoteProperty -Name Run -Value $block -PassThru
        $tuple = [System.Tuple]::Create($block, 1)
        $box = [System.Runtime.CompilerServices.StrongBox[object]]::new($block); $pointer = [ref]$block; $entries = @([System.Collections.DictionaryEntry]::new('run', $block))
        $deep = @{ a = @{ b = @(@{ c = [pscustomobject]@{ d = $shared } }) } }
        foreach ($get in { & $shared.run }, { & $locked.run }, { & $net.Run }, { & $tuple.Item1 }, { & $box.Value }, { & $pointer.Value }, { & $entries[0].Value }, { $deep }) {
            { New-UDPivotTemplateStore @script:none -Get $get } | Should -Throw '*Keep script blocks in variables, hashtables*' -Because "$get"
        }
        function Get-Own { 'own' }
        $command = Get-Command -Name Get-Own
        { New-UDPivotTemplateStore @script:none -Get { & $command } } | Should -Throw '*FunctionInfo*by its name*'
    }

    It 'no object whose own code runs in the app: refused when the store is made' {
        # classes in a text: Pester runs this file in scopes that a class of the file would not see
        . ([scriptblock]::Create(@'
class PivotStoreBound { [string]$Text = 'c'; [string] Read() { return $this.Text } static [string] Of() { return 's' } }
class PivotStoreHeir : PivotStoreBound { }
class PivotStoreOne { static [PivotStoreOne]$Instance = [PivotStoreOne]::new(); static [scriptblock]$Run = { 1 }; static [string]$Text = 'text'; [string] Read() { return 's' } }
class PivotStorePlain { [string]$Text = 'plain' }
[NoRunspaceAffinity()] class PivotStoreFree { [string]$Text = 'free'; [string] Read() { return $this.Text } static [string] Of() { return 'free static' } }
$bound = [PivotStoreBound]::new(); $heir = [PivotStoreHeir]::new(); $plain = [PivotStorePlain]::new(); $free = [PivotStoreFree]::new()
$callStatic = { [PivotStoreBound]::Of() }, { $m = [PivotStoreBound]::Of; $m.Invoke() }, { $t = [PivotStoreBound]; $t::Of() }
$useProperty = { [PivotStoreOne]::Instance.Read() }, { & ([PivotStoreOne]::Run) }
$fine = { $plain.Text; $free.Read(); [PivotStoreFree]::Of(); [PivotStoreBound]::new().Read(); [PivotStoreOne]::Text; $plain -is [PivotStoreBound]; [string]::Concat('a', 'b') }
'@))
        $delegate = [Func[string]] { 'd' }; $net = [Func[string, string]][System.IO.Path]::GetFileName
        $method = [pscustomobject]@{ A = 1 } | Add-Member -MemberType ScriptMethod -Name Read -Value { 'm' } -PassThru
        $table = @{ inner = @($bound) }
        foreach ($get in { $bound.Read() }, { $heir.Read() }, { $delegate.Invoke() }, { $method.Read() }, { $table.inner[0].Read() }) {
            { New-UDPivotTemplateStore @script:none -Get $get } | Should -Throw '*inside the script block*' -Because "$get"
        }
        foreach ($get in $callStatic) { { New-UDPivotTemplateStore @script:none -Get $get } | Should -Throw '*PivotStoreBound*NoRunspaceAffinity*' -Because "$get" }
        foreach ($get in $useProperty) { { New-UDPivotTemplateStore @script:none -Get $get } | Should -Throw '*PivotStoreOne]::*' -Because "$get" }
        $load = $bound.Read; $run = { 1 }.Invoke
        foreach ($get in { $load.Invoke() }, { $run.Invoke() }) { { New-UDPivotTemplateStore @script:none -Get $get } | Should -Throw '*inside the script block*' -Because "$get" }
        & $script:call (New-UDPivotTemplateStore @script:none -Get $fine) | Should -Be @('plain', 'free', 'free static', 'c', 'text', $false, 'ab')
        & $script:call (New-UDPivotTemplateStore @script:none -Get { $net.Invoke('/a/b') }) | Should -Be 'b'
    }

    It 'a function''s variable that hides a $script: one of the same name, when the code uses both' {
        $script:source = 'app'
        function New-Hidden { param($source) New-UDPivotTemplateStore @script:none -Get { $source; $script:source } }
        { New-Hidden -source 'mine' } | Should -Throw '*"source"*'
    }
}
