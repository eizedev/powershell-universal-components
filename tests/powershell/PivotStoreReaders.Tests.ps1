#Requires -Version 7.4
# Pester tests for many readers of a store of New-UDPivotTemplateStore, also with the examples
# of docs/pivot/own-store.md.
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSAvoidGlobalVars', '', Justification = 'The variables of an app are global in PSU')]
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSReviewUnusedParameter', '', Justification = 'The stubs take the parameters of the commands they stand for')]
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '', Justification = 'The stubs change a dictionary only')]
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseApprovedVerbs', '', Justification = 'valkey-cli is the name of the program')]
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSAvoidOverwritingBuiltInCmdlets', '', Justification = 'The S3 example imports a module that is not installed here')]
param()

BeforeAll { . (Join-Path $PSScriptRoot 'PivotStoreSetup.ps1') }

Describe 'A custom store with many readers' {
    BeforeAll {
        # Save and Delete note what they did, so a store that does nothing cannot pass
        $script:check = {
            param($Store, $Db, $Writes)
            @(& $script:manyReaders $Store) | Group-Object { $_.Split(':')[0] } | ForEach-Object { "$($_.Count) $($_.Name), first $($_.Group[0])" } | Should -BeNullOrEmpty
            $Db.Count | Should -Be 0 -Because 'each reader deletes what they stored'
            $Writes.Count | Should -Be (12 * 6 * 4) -Because '12 readers, 6 rounds, a save, a publish and two deletes'
        }
        # classes in a file of their own, which the app loads
        $script:classes = Join-Path $TestDrive 'classes.ps1'
        Set-Content -LiteralPath $script:classes -Value 'class PivotStoreKey { [string]$Text; PivotStoreKey([string]$Text) { $this.Text = $Text } [string] Read() { return $this.Text } }'
    }
    BeforeEach {
        $db = [System.Collections.Concurrent.ConcurrentDictionary[string, string]]::new()
        $writes = [System.Collections.Concurrent.ConcurrentBag[string]]::new()
        # The app's code does all the work: it reads $Request of the block that calls it, or gets it from code
        # of another module, waits in between and lets a .NET method fill a variable
        $work = {
            param($Action)
            if ($args) { $Request = $args[0] }
            $prefix = if ($Request.Scope -eq 'shared') { 'shared/' } else { "users/$($Request.UserKey)/" }
            Start-Sleep -Milliseconds 1
            $json = $null
            switch ($Action) {
                'Get' { foreach ($key in $db.Keys) { if ($key.StartsWith($prefix) -and $db.TryGetValue($key, [ref]$json)) { [pscustomobject]@{ FileName = $key.Split('/')[-1]; Json = $json } } } }
                'Save' { $writes.Add($Request.Key); $db[$Request.Key] = $Request.Json }
                'Delete' { $writes.Add($Request.Key); $null = $db.TryRemove($Request.Key, [ref]$json) }
            }
        }
        $null = $work
    }

    It 'the app''s code <Form>' -ForEach @(
        @{ Form = 'in a variable'; Call = '& $work' }
        @{ Form = 'in a hashtable'; Call = '& $held.run'; Hold = { @{ run = $work } } }
        @{ Form = 'in an [ordered] table'; Call = '& $held.run'; Hold = { [ordered]@{ run = $work } } }
        @{ Form = 'in a [pscustomobject]'; Call = '& $held.Run'; Hold = { [pscustomobject]@{ Run = $work } } }
        @{ Form = 'in an array'; Call = '& $held[1]'; Hold = { , @(1, $work) } }
        @{ Form = 'in a List'; Call = '& $held[0]'; Hold = { $list = [System.Collections.Generic.List[object]]::new(); $list.Add($work); , $list } }
        @{ Form = 'in an ArrayList'; Call = '& $held[0]'; Hold = { , [System.Collections.ArrayList]@(, $work) } }
        @{ Form = 'in a Dictionary'; Call = '& $held.run'; Hold = { $table = [System.Collections.Generic.Dictionary[string, scriptblock]]::new(); $table.Add('run', $work); $table } }
        @{ Form = 'three levels deep'; Call = '& $held.stores[0].Run'; Hold = { @{ stores = @([pscustomobject]@{ Run = $work }) } } }
        @{ Form = 'as a closure'; Call = '& $held $Request'; Hold = { { param($Request, $Action) & $work $Action $Request }.GetNewClosure() } }
    ) {
        $held = if ($Hold) { . $Hold }
        $null = $held
        # run here, the text gives script blocks of this scope, like those an app writes
        $code = . ([scriptblock]::Create((@(foreach ($action in 'Get', 'Save', 'Delete') { "{ param(`$Request) $Call $action }" }) -join '; ')))
        & $script:check (New-UDPivotTemplateStore -Get $code[0] -Save $code[1] -Delete $code[2]) $db $writes
    }

    It 'the app''s code in functions, with a filter, an alias and a pipeline' {
        function Get-Prefix { param($Request) if ($Request.Scope -eq 'shared') { 'shared/' } else { "users/$($Request.UserKey)/" } }
        filter Select-Stored { Start-Sleep -Milliseconds 1; if ($_.StartsWith($args[0])) { $_ } }
        function Read-Stored { param($Request) $db.Keys | Select-Stored (Get-Prefix $Request) | ForEach-Object { [pscustomobject]@{ FileName = $_.Split('/')[-1]; Json = $db[$_] } } | Where-Object Json }
        function Write-Stored { [CmdletBinding()] param([Parameter(Mandatory)][string]$Key, [string]$Json) $writes.Add($Key); Start-Sleep -Milliseconds 1; if ($Json) { $db[$Key] = $Json } else { $null = $db.TryRemove($Key, [ref]$Json) } }
        Set-Alias -Name PivotStoreWrite -Value Write-Stored
        $store = New-UDPivotTemplateStore -Get { param($Request) Read-Stored $Request } -Save { param($Request) PivotStoreWrite -Key $Request.Key -Json $Request.Json } -Delete { param($Request) PivotStoreWrite -Key $Request.Key }
        & $script:check $store $db $writes
    }

    It 'a function of another module that makes the store with the app''s script blocks' {
        # the variables of an app are global in PSU, and from a module only those are found
        $global:PivotStoreWork = $work.GetNewClosure()
        $helper = New-Module -Name PivotStoreHelper -ScriptBlock {
            $db = 'of the helper module'
            function New-HelperStore { param($Block) $null = $db; $script:run = $Block; New-UDPivotTemplateStore -Get { param($Request) & $run 'Get' $Request } -Save { param($Request) & $run 'Save' $Request } -Delete { param($Request) & $run 'Delete' $Request } }
        }
        try { & $script:check (New-HelperStore -Block { param($Action, $Request) & $PivotStoreWork $Action $Request }) $db $writes }
        finally { Remove-Module -ModuleInfo $helper -ErrorAction Ignore; Remove-Variable -Name PivotStoreWork -Scope Global }
    }

    It 'classes of another file of the app' {
        # parsed before the classes are loaded, as in an app that begins with its dot-sourced files
        . ([scriptblock]::Create(@'
. $script:classes
$get = { param($Request) $prefix = if ($Request.Scope -eq 'shared') { 'shared/' } else { "users/$($Request.UserKey)/" }; foreach ($k in $db.Keys) { [PivotStoreKey]$key = [PivotStoreKey]::new($k); Start-Sleep -Milliseconds 1; if ($key.Read().StartsWith($prefix) -and $db[$k]) { [pscustomobject]@{ FileName = $key.Read().Split('/')[-1]; Json = $db[$k] } } } }
$save = { param($Request) $key = [PivotStoreKey]::new($Request.Key); Start-Sleep -Milliseconds 1; $writes.Add($key.Read()); $db[$key.Read()] = $Request.Json }
$delete = { param($Request) $key = [PivotStoreKey]::new($Request.Key); Start-Sleep -Milliseconds 1; $writes.Add($key.Read()); $old = $null; $null = $db.TryRemove($key.Read(), [ref]$old) }
'@))
        & $script:check (New-UDPivotTemplateStore -Get $get -Save $save -Delete $delete) $db $writes
    }
}

Describe 'The stores of docs/pivot/own-store.md' {
    BeforeAll {
        $text = Get-Content -LiteralPath (Join-Path $PSScriptRoot '..' '..' 'docs' 'pivot' 'own-store.md') -Raw
        $script:example = { param($Heading) [regex]::Match($text, "(?s)### $Heading.*?``````powershell\r?\n(.*?)\r?\n``````").Groups[1].Value }
    }

    It '<Heading>: saves, lists and deletes for many readers' -ForEach @(
        @{ Heading = 'SQL Server' }, @{ Heading = 'Valkey or Redis' }, @{ Heading = 'S3' }
    ) {
        # the server of each example; the app defines it, so the example's code finds it as its own
        $rows = [System.Collections.Concurrent.ConcurrentDictionary[string, string]]::new()
        function valkey-cli {
            # a program sets it with each call, a function does not
            $global:LASTEXITCODE = 0
            $words = @(foreach ($word in $args) { if ($word -notlike '-*') { $word } }); $words = $words[1..($words.Count - 1)]
            switch ($words[0]) {
                'HVALS' { foreach ($k in $rows.Keys) { if ($k.StartsWith("$($words[1])|")) { $rows[$k] } } }
                'HSET' { if ($words[3] -match '\n') { throw 'one line per view' }; $rows["$($words[1])|$($words[2])"] = $words[3]; 1 }
                'HDEL' { $old = $null; [int]$rows.TryRemove("$($words[1])|$($words[2])", [ref]$old) }
            }
        }
        function Import-Module { }
        function Get-S3Object { param($BucketName, $EndpointUrl, $Prefix) foreach ($k in $rows.Keys) { if ($k.StartsWith($Prefix)) { [pscustomobject]@{ Key = $k } } } }
        function Read-S3Object { param($BucketName, $EndpointUrl, $Key, $File) Set-Content -LiteralPath $File -Value $rows[$Key] }
        function Write-S3Object { param($BucketName, $EndpointUrl, $Key, $Content, $ContentType) $rows[$Key] = $Content }
        function Remove-S3Object { param($BucketName, $EndpointUrl, $Key, [switch]$Force) $old = $null; $null = $rows.TryRemove($Key, [ref]$old) }
        . ([scriptblock]::Create(@'
[NoRunspaceAffinity()] class PivotStoreReader { [System.Collections.Queue]$Found = @(); [object]$Row; [bool] Read() { if ($this.Found.Count) { $this.Row = $this.Found.Dequeue(); return $true }; return $false } [string] GetString([int]$i) { return $this.Row[$i] } }
[NoRunspaceAffinity()] class PivotStoreParameters { [hashtable]$All = @{}; [object] AddWithValue([string]$Name, [object]$Value) { $this.All[$Name] = $Value; return $null } }
[NoRunspaceAffinity()] class PivotStoreCommand {
    [System.Collections.Concurrent.ConcurrentDictionary[string, string]]$Rows; [string]$CommandText; [PivotStoreParameters]$Parameters = [PivotStoreParameters]::new()
    [PivotStoreReader] ExecuteReader() {
        $p = $this.Parameters.All; $key = '{0}|{1}|' -f $p['@Scope'], $p['@UserKey']; $reader = [PivotStoreReader]::new()
        if ($this.CommandText -like 'SELECT*') { foreach ($k in $this.Rows.Keys) { if ($k.StartsWith($key)) { $reader.Found.Enqueue(@($k.Substring($key.Length), $this.Rows[$k])) } } }
        elseif ($this.CommandText -like 'MERGE*') { $this.Rows[$key + $p['@FileName']] = $p['@Json'] }
        else { $old = $null; $null = $this.Rows.TryRemove($key + $p['@FileName'], [ref]$old) }
        return $reader
    }
}
[NoRunspaceAffinity()] class PivotStoreConnection { [object]$Rows; PivotStoreConnection([object]$Rows) { $this.Rows = $Rows } [void] Open() { } [void] Dispose() { } [PivotStoreCommand] CreateCommand() { return [PivotStoreCommand]@{ Rows = $this.Rows } } }
'@))
        $code = (& $script:example $Heading).Replace('$Secret:PivotViewsDb', "'the database'").Replace('[Microsoft.Data.SqlClient.SqlConnection]::new($connectionString)', '[PivotStoreConnection]::new($rows)')
        $code | Should -Match 'New-UDPivotTemplateStore'
        . ([scriptblock]::Create($code))
        @(& $script:manyReaders $store) | Group-Object | ForEach-Object { "$($_.Count) $($_.Name)" } | Should -BeNullOrEmpty
        $rows.Count | Should -Be 0 -Because 'each reader deletes what they stored'
        & $script:module { param($s) Invoke-UDPivotTemplateStore -Store $s -Action Save -Scope user -UserName 'alex' -Name 'Kept' -View @{ rows = @('Team') } -SourceId 'tickets' } $store
        $rows.Count | Should -Be 1
    }
}
