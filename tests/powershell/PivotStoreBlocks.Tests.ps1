#Requires -Version 7.4
# Pester tests for what a script block of New-UDPivotTemplateStore finds of the app.
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSAvoidGlobalVars', '', Justification = 'Whether a block finds a $global: variable of the app is what is tested')]
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSReviewUnusedParameter', '', Justification = 'The script blocks under test find the parameters by name')]
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '', Justification = 'They make a store object, nothing else')]
param()

BeforeAll { . (Join-Path $PSScriptRoot 'PivotStoreSetup.ps1') }

Describe 'What a script block of a custom store finds of the app' {
    BeforeAll { $script:none = @{ Save = { }; Delete = { } } }

    It 'variables: plain, $script:, $global:, splatted, in a text, after $using:, read only, false, empty' {
        $plain = 'p'; $script:scoped = 's'; $global:PivotStoreTest = 'g'; $splat = @{ Name = 'x' }; $no = $false; $empty = @(); $one = @('only')
        Set-Variable -Name fixed -Value 'f' -Option ReadOnly
        try {
            $store = New-UDPivotTemplateStore @script:none -Get {
                function Show { param($Name) $Name }
                $plain; $script:scoped; $global:PivotStoreTest; Show @splat; "in $plain"; 1 | ForEach-Object -Parallel { $using:plain }
                $fixed; $no.GetType().Name; $empty.GetType().Name; $one.GetType().Name
            }
            & $script:call $store | Should -Be @('p', 's', 'g', 'x', 'in p', 'p', 'f', 'Boolean', 'Object[]', 'Object[]')
        }
        finally { Remove-Variable -Name PivotStoreTest -Scope Global }
    }

    It 'functions with either kind of parameters, filters, aliases, and what those use in turn' {
        $suffix = '!'
        function Add-Suffix($text, $more = '?') { "$text$more$suffix" }
        filter Edit-Each { Add-Suffix $_ }
        function Get-Two { param([Parameter(Mandatory)][string]$Text) $Text, $Text | Edit-Each }
        Set-Alias -Name two -Value Get-Two
        $store = New-UDPivotTemplateStore @script:none -Get { param($Request) two -Text $Request.User }
        & $script:call $store | Should -Be @('alex?!', 'alex?!')
    }

    It 'closures keep their own values, also two of the same code' {
        $make = { param($Name) { $Name }.GetNewClosure() }
        $a = & $make 'a'; $b = & $make 'b'; $Name = 'app'
        $store = New-UDPivotTemplateStore @script:none -Get { & $a; & $b; $Name }
        & $script:call $store | Should -Be @('a', 'b', 'app')
        & $script:call (New-UDPivotTemplateStore @script:none -Get (& $make 'c')) | Should -Be 'c'
    }

    It 'blocks in hashtables, arrays and objects run as copies too; other objects in them stay the app''s' {
        $db = [System.Collections.Generic.List[string]]::new()
        # the app's own block would give the app's value of now
        $moment = 'then'
        $where = { $moment; $db.Add('called') }
        $table = @{ run = $where; db = $db; inner = @{ run = $where } }; $list = @($where, 1); $object = [pscustomobject]@{ Run = $where }; $order = [ordered]@{ run = $where }
        $store = New-UDPivotTemplateStore @script:none -Get {
            & $where; & $table.run; & $table.inner.run; & $list[0]; & $object.Run; & $order.run
            $table.db.Add('direct')
        }
        $moment = 'now'
        & $script:call $store | Should -Be (@('then') * 6)
        $db.Count | Should -Be 7
        # the app's own table still holds the app's block
        [object]::ReferenceEquals($table.run, $where) | Should -BeTrue
    }

    It 'names that a table has itself, such as $keys and a function Keys' {
        function Keys { "function $keys" }
        $keys = 'k1'; $values = 'v1'; $count = 7; $comparer = 'c1'; $folder = 'views'
        $table = [System.Collections.Generic.Dictionary[string, object]]::new(); $table.Add('Comparer', 'in it'); $table.Add('Keys', { "block $folder" })
        $get = { "$keys|$values|$count|$comparer|$folder"; Keys; & $table['Keys']; $table['Comparer'] }
        & $script:call (New-UDPivotTemplateStore @script:none -Get $get) | Should -Be @('k1|v1|7|c1|views', 'function k1', 'block views', 'in it')
        & $script:call (New-UDPivotTemplateStore @script:none -Get { $keys = 1, 2; "$keys $folder" }) | Should -Be '1 2 views'
        Set-Alias -Name values -Value Keys
        & $script:call (New-UDPivotTemplateStore @script:none -Get { values; $folder }) | Should -Be @('function k1', 'views')
    }

    It 'an object that PowerShell shows as its JSON, and a program that fails' {
        $json = [Newtonsoft.Json.Linq.JObject]::Parse('{ "folder": "views" }'); $config = @{ json = $json; rows = [Newtonsoft.Json.Linq.JArray]::FromObject([int[]](1..11000)); list = @([Newtonsoft.Json.Linq.JArray]::FromObject([int[]](1..11000))) }
        & $script:call (New-UDPivotTemplateStore @script:none -Get { $json['folder'].ToString(); $config.json['folder'].ToString() }) | Should -Be @('views', 'views')
        $run = { & (Get-Process -Id $PID).Path -NoProfile -Command 'exit 3'; if ($LASTEXITCODE) { throw "code $LASTEXITCODE" } }
        { & $script:call (New-UDPivotTemplateStore @script:none -Get { & $run }) } | Should -Throw '*code 3*'
    }

    It 'an app that comes from a module: that module''s variables and private functions' {
        $app = New-Module -Name PivotStoreApp -ScriptBlock {
            $script:prefix = 'mod'
            function Get-Private { "$script:prefix private" }
            function New-AppStore { param($Extra) New-UDPivotTemplateStore -Get { Get-Private; $prefix; $Extra } -Save { } -Delete { } }
            Export-ModuleMember -Function New-AppStore
        }
        try { & $script:call (& $app { New-AppStore -Extra 'local' }) | Should -Be @('mod private', 'mod', 'local') }
        finally { Remove-Module -ModuleInfo $app -ErrorAction Ignore }
    }

    It 'a module that makes the store with the app''s blocks: each side finds its own names' {
        $folder = 'app'; $global:PivotStoreTop = 'top'
        function global:Get-PivotStoreTop { 'app function' }
        $wrap = New-Module -Name PivotStoreWrap -ScriptBlock {
            $folder = 'module'
            function Get-Inner { 'module function' }
            function New-Wrapped { param($Get, $Helper) $null = $folder; New-UDPivotTemplateStore -Get $Get -Save { & $Helper; $folder; Get-Inner } -Delete { & $Helper } }
        }
        # variables of a function of the app
        function New-Page { param($Extra) $folder = 'page'; New-Wrapped -Get { $folder; $Extra; $script:PivotStoreTop; Get-PivotStoreTop } -Helper { "helper $folder" } }
        try {
            $store = New-Page -Extra 'extra'
            & $script:call $store | Should -Be @('page', 'extra', 'top', 'app function')
            & $script:call $store Save | Should -Be @('helper page', 'module', 'module function')
            # PowerShell does not show a module what a function got in another way than by an assignment
            function New-Dotted { Set-Variable -Name dotted -Value 'd'; New-Wrapped -Get { "[$dotted]" } -Helper { } }
            $warned, $store = New-Dotted 3>&1
            "$warned" | Should -Match 'use \$dotted, which'
            & $script:call $store | Should -Be '[]'
            # nor a function of an app script that runs in a scope of its own
            function Get-PivotStoreHidden { 1 }
            $warned = New-Wrapped -Get { function Show { 1 }; Show; Get-Date; Get-PivotStoreHidden } -Helper { } 3>&1 | Where-Object { $_ -is [System.Management.Automation.WarningRecord] }
            "$warned" | Should -Match 'call Get-PivotStoreHidden, which is not found'
            # one name, two places: the app has set both
            function New-Both { $level = 'both'; New-Wrapped -Get { $level; $script:PivotStoreTop; $PivotStoreTop } -Helper { } }
            New-Both 3>&1 | Where-Object { $_ -is [System.Management.Automation.WarningRecord] } | Should -BeNullOrEmpty
        }
        finally { Remove-Module -ModuleInfo $wrap -ErrorAction Ignore; Remove-Item -LiteralPath 'function:Get-PivotStoreTop'; Remove-Variable -Name PivotStoreTop -Scope Global }
    }

    It 'names PSU sets for each reader while the app starts: empty, with a warning; those of the code are its own' {
        $run = { param($Text) "$Text $query" }
        $store = New-UDPivotTemplateStore @script:none -Get {
            param($Request)
            if ($Request.Missing) { $cookies = 'set' }
            "[$cookies]"
            $query = 'SELECT'; $null = $query; & $run 'my'; "[$Headers]"
        } -WarningVariable warned -WarningAction SilentlyContinue
        "$warned" | Should -Match '\$Headers.*\$Request\.User'
        "$warned" | Should -Not -Match 'cookies|query'
        # the runspace of an event, as PSU sets it up
        $shell = [powershell]::Create()
        try {
            $null = $shell.AddScript({
                    param($Path, $Store)
                    foreach ($name in 'User', 'Headers', 'Cookies', 'Query') { Set-Variable -Name $name -Value 'of the reader' -Scope Global }
                    & (Import-Module $Path -PassThru) { param($s) Invoke-UDPivotStoreBlock -Store $s -Name Get -Request ([pscustomobject]@{ User = 'alex' }) } $Store
                    "$User $Headers"
                }).AddArgument($script:path).AddArgument($store)
            $shell.Invoke() | Should -Be @('[]', 'my SELECT', '[]', 'of the reader of the reader')
        }
        finally { $shell.Dispose() }
    }

    It 'nothing of the pivot module: no private function, no setting' {
        $store = New-UDPivotTemplateStore @script:none -Get { "[$DefaultMaxUserViews]"; "[$script:StoreRegistryName]"; "[$code]"; [bool](Get-Command -Name Get-UDPivotSha256 -ErrorAction Ignore) }
        & $script:call $store | Should -Be @('[]', '[]', '[]', $false)
        # a name the module uses itself is the app's
        $DefaultMaxUserViews = 7; $Store = 'app'; $Name = 'n'; $code = 'c'; $modules = 'm'
        function Get-UDPivotSha256 { 'app function' }
        & $script:call (New-UDPivotTemplateStore @script:none -Get { $DefaultMaxUserViews; $Store; $Name; $code; $modules; Get-UDPivotSha256 }) | Should -Be @(7, 'app', 'n', 'c', 'm', 'app function')
    }

    It 'no global variable of the call before, however it was set' {
        $store = New-UDPivotTemplateStore @script:none -Get {
            param($Request)
            if (-not $global:PivotStoreReader) { $global:PivotStoreReader = $Request.User }
            if (-not (Get-Variable -Name PivotStoreOther -Scope Global -ErrorAction Ignore)) { Set-Variable -Name PivotStoreOther -Value $Request.User -Scope Global }
            [int]$global:PivotStoreKept = 5
            Remove-Variable -Name PivotStoreGone -Scope Global
            "$global:PivotStoreOut$global:PivotStoreTee"
            $null = Write-Output $Request.User -OutVariable global:PivotStoreOut | Tee-Object -Variable global:PivotStoreTee
            $global:PivotStoreReader; $global:PivotStoreOther
        }
        $global:PivotStoreKept = 'text'; $global:PivotStoreGone = 'back'
        try {
            foreach ($reader in 'alex', 'kim') {
                & $script:module { param($s, $u) Invoke-UDPivotStoreBlock -Store $s -Name Get -Request ([pscustomobject]@{ User = $u }) } $store $reader | Should -Be @('', $reader, $reader)
            }
            $global:PivotStoreKept, $global:PivotStoreGone | Should -Be @('text', 'back')
            Get-Variable -Name PivotStoreReader, PivotStoreOther, PivotStoreOut, PivotStoreTee -Scope Global -ErrorAction Ignore | Should -BeNullOrEmpty
        }
        finally { Remove-Variable -Name PivotStoreKept, PivotStoreGone -Scope Global }
    }

    It 'script blocks at any depth, also in a table that holds itself' {
        $moment = 'then'
        $table = @{ a = @{ b = @(1, @{ c = [pscustomobject]@{ d = [ordered]@{ run = { $moment } } } }) } }
        $table.self = $table
        $store = New-UDPivotTemplateStore @script:none -Get { & $table.self.a.b[1].c.d.run }
        $moment = 'now'
        & $script:call $store | Should -Be 'then'
    }

    It 'a class made in a block: its methods find the variables and functions of the app' {
        . ([scriptblock]::Create(@'
$prefix = 'app'; $script:level = 'high'
function Get-PivotStorePart($text) { "$prefix $text" }
class PivotStoreBase { [string] Part() { return Get-PivotStorePart 'part' } }
class PivotStoreReader : PivotStoreBase { [string]$Name; PivotStoreReader([string]$name) { $this.Name = $name } [string] Level() { return $script:level } }
$get = { param($Request) $reader = [PivotStoreReader]::new($Request.User); $reader.Name; $reader.Part(); $reader.Level() }
'@))
        $store = New-UDPivotTemplateStore @script:none -Get $get -WarningVariable warned
        $warned | Should -BeNullOrEmpty
        & $script:call $store | Should -Be @('alex', 'app part', 'high')
        # a class of another file cannot be read: say so
        foreach ($text in '[PivotStoreReader]::new(1).Level()', '([PivotStoreReader]@{}).Level()', '[PivotStoreReader[]]::new(1)', '[System.Collections.Generic.List[PivotStoreReader]]::new()', '@{} -as [PivotStoreReader]') {
            $null = New-UDPivotTemplateStore @script:none -Get ([scriptblock]::Create($text)) -WarningVariable warned -WarningAction SilentlyContinue
            "$warned" | Should -Match 'objects of PivotStoreReader' -Because $text
        }
        $null = New-UDPivotTemplateStore @script:none -Get ([scriptblock]::Create('1 -is [PivotStoreReader]')) -WarningVariable warned
        $warned | Should -BeNullOrEmpty
    }

    It 'a class named in an array or a list, and a parameter with the default of the same name' {
        . ([scriptblock]::Create(@'
$script:level = 'high'; $root = 'app root'
class PivotStoreEntry { [string]$Name; [string] Level() { return $script:level } }
function Get-PivotStoreRoot { param($root = $root) $root }
$array = { $items = [PivotStoreEntry[]]::new(1); $items[0] = @{ Name = 'a' }; $items[0].Level() }
$list = { $items = [System.Collections.Generic.List[PivotStoreEntry]]::new(); $items.Add(@{ Name = 'a' }); $items[0].Level(); Get-PivotStoreRoot }
'@))
        & $script:call (New-UDPivotTemplateStore @script:none -Get $array -WarningVariable warned) | Should -Be 'high'
        & $script:call (New-UDPivotTemplateStore @script:none -Get $list -WarningVariable +warned) | Should -Be @('high', 'app root')
        $warned | Should -BeNullOrEmpty
    }

    It 'functions called as global: and script:, an alias with an option, and one defined too late' {
        function global:Get-PivotStoreGlobal { "global $PivotStoreSide" }
        function script:Get-PivotStoreScript { 'script' }
        Set-Alias -Name PivotStoreFixed -Value Get-PivotStoreScript -Option ReadOnly
        $global:PivotStoreSide = 'side'
        try {
            $store = New-UDPivotTemplateStore @script:none -Get { global:Get-PivotStoreGlobal; script:Get-PivotStoreScript; PivotStoreFixed } -WarningVariable warned
            $warned | Should -BeNullOrEmpty
            & $script:call $store | Should -Be @('global side', 'script', 'script')
            # the runspace has its own function again
            function global:Get-PivotStoreGlobal { 'of the runspace' }
            $null = & $script:module { param($s) Invoke-UDPivotStoreBlock -Store $s -Name Get -Request ([pscustomobject]@{}) } $store
            Get-PivotStoreGlobal | Should -Be 'of the runspace'
            Remove-Item -LiteralPath 'function:Get-PivotStoreGlobal'
            $null = & $script:module { param($s) Invoke-UDPivotStoreBlock -Store $s -Name Get -Request ([pscustomobject]@{}) } $store
            Get-Command -Name Get-PivotStoreGlobal -ErrorAction Ignore | Should -BeNullOrEmpty
        }
        finally { Remove-Item -LiteralPath 'function:Get-PivotStoreGlobal' -ErrorAction Ignore; Remove-Variable -Name PivotStoreSide -Scope Global }
        $null = New-UDPivotTemplateStore @script:none -Get { Get-PivotStoreTooLate; Get-Date; Invoke-Pester } -WarningVariable warned -WarningAction SilentlyContinue
        "$warned" | Should -Match 'call Get-PivotStoreTooLate, which is not found'
        # programs, and what the code itself brings
        $program = (Get-Command -CommandType Application -Name hostname | Select-Object -First 1).Name
        foreach ($text in $program, 'Set-Alias -Name PivotStoreMade -Value Get-Date; PivotStoreMade', 'New-Item -Path function:Get-PivotStoreMade -Value { 1 }; Get-PivotStoreMade', '. ./functions.ps1; Get-PivotStoreMade', 'Set-Item function:/Get-PivotStoreMade { 1 }; Get-PivotStoreMade', 'Get-ChildItem function:', 'Test-Path function:global:', '& ''a[b''') {
            $null = New-UDPivotTemplateStore @script:none -Get ([scriptblock]::Create($text)) -WarningVariable warned
            $warned | Should -BeNullOrEmpty -Because $text
        }
    }

    It 'script blocks in $PSDefaultParameterValues' {
        function Get-PivotStoreDefault { [CmdletBinding()] param($Text) $Text }
        $PSDefaultParameterValues = [System.Management.Automation.DefaultParameterDictionary]::new(@{ 'Get-PivotStoreDefault:Text' = { 'by default' } })
        & $script:call (New-UDPivotTemplateStore @script:none -Get { Get-PivotStoreDefault }) | Should -Be 'by default'
    }

    It 'a type the block loads itself' {
        $store = New-UDPivotTemplateStore @script:none -Get { Add-Type -TypeDefinition 'public static class PivotStoreLate { public static string Of() { return "late"; } }'; [PivotStoreLate]::Of() }
        & $script:call $store | Should -Be 'late'
    }

    It 'a function read as ${function:name}' {
        function Get-PivotStoreRead { 'read' }
        & $script:call (New-UDPivotTemplateStore @script:none -Get { & ${function:Get-PivotStoreRead} }) | Should -Be 'read'
    }

    It 'a module the block loads keeps its global variables for the next call' {
        $file = Join-Path $TestDrive 'PivotStoreState.psm1'
        Set-Content -LiteralPath $file -Value '$global:PivotStoreState = "db"; function Get-PivotStoreState { "server=$global:PivotStoreState" }'
        $store = New-UDPivotTemplateStore @script:none -Get { Import-Module $file; Get-PivotStoreState }
        try {
            foreach ($call in 1..3) { & $script:module { param($s) Invoke-UDPivotStoreBlock -Store $s -Name Get -Request ([pscustomobject]@{}) } $store | Should -Be 'server=db' -Because "call $call" }
        }
        finally { Remove-Module -Name PivotStoreState -ErrorAction Ignore; Remove-Variable -Name PivotStoreState -Scope Global -ErrorAction Ignore }
    }

    It 'a long list of data: read once, never per call, and too many nested objects are refused' {
        $box = @{ run = { 'ran' }; rows = @(foreach ($i in 1..5000) { [pscustomobject]@{ Id = $i } }) }
        $store = New-UDPivotTemplateStore @script:none -Get { & $box.run; $box.rows.Count }
        & $script:call $store | Should -Be @('ran', 5000)
        $code = & $script:module { param($s) Get-UDPivotStoredCode -Store $s } $store
        $code.Holders.Count | Should -Be 1 -Because 'a call reads only what holds a script block'
        $nested = @(foreach ($i in 1..10001) { , @(@{ Id = $i }) })
        { New-UDPivotTemplateStore @script:none -Get { $nested } } | Should -Throw '*too many*'
        # one of the block's own under the same name does not matter
        & $script:call (New-UDPivotTemplateStore @script:none -Get { $nested = 'mine'; $nested }) | Should -Be 'mine'
    }

    It 'aliases of aliases, and an alias that names itself' {
        function Get-End { 'end' }
        Set-Alias -Name PivotStoreTwo -Value Get-End; Set-Alias -Name PivotStoreOne -Value PivotStoreTwo
        & $script:call (New-UDPivotTemplateStore @script:none -Get { PivotStoreOne }) | Should -Be 'end'
        Set-Alias -Name PivotStoreLoop -Value PivotStoreLoop
        { New-UDPivotTemplateStore @script:none -Get { PivotStoreLoop } } | Should -Not -Throw
    }

    It 'an app''s variable the block only has the name of does not matter' {
        $reader = [pscustomobject]@{ A = 1 } | Add-Member -MemberType ScriptMethod -Name Read -Value { 'm' } -PassThru
        $row = $reader; $part = $reader
        $store = New-UDPivotTemplateStore @script:none -Get { param($part) $reader = 'own'; $reader; foreach ($row in 1, 2) { $row } }
        & $script:call $store | Should -Be @('own', 1, 2)
        # read before it is set, or after a condition: the app's
        foreach ($get in { $reader; $reader = 1 }, { if ($args) { $reader = 1 }; $reader }, { $reader = $reader }, { param($a = $reader) $a }) {
            { New-UDPivotTemplateStore @script:none -Get $get } | Should -Throw '*$reader*' -Because "$get"
        }
    }

    It 'the app''s $ErrorActionPreference: a failed cmdlet is an error of the save' {
        $ErrorActionPreference = 'Stop'
        $store = New-UDPivotTemplateStore -Get { } -Delete { } -Save { Get-Item -LiteralPath '/no/such/file'; 'went on' }
        { & $script:call $store Save } | Should -Throw
        $ErrorActionPreference = 'Continue'
        $store = New-UDPivotTemplateStore -Get { } -Delete { } -Save { Get-Item -LiteralPath '/no/such/file' -ErrorAction Ignore; 'went on' }
        & $script:call $store Save | Should -Be 'went on'
    }

    It 'the values of the moment the store is made; objects are shared' {
        $value = 'then'; $shared = [System.Collections.Concurrent.ConcurrentDictionary[string, string]]::new()
        $store = New-UDPivotTemplateStore @script:none -Get { $value; $shared['k'] }
        $value = 'now'; $shared['k'] = 'now'
        & $script:call $store | Should -Be @('then', 'now')
    }

    It 'a variable a block sets lasts for the call, and making the store says so' {
        $script:token = $null; $global:PivotStoreCount = 1; $global:PivotStoreReadOnly = 'read'
        try {
            $store = New-UDPivotTemplateStore @script:none -Get {
                function Get-Token { if (-not $token) { $script:token = 'new' }; $token }
                Get-Token; $global:PivotStoreCount++; $global:PivotStoreCount; $null = $global:PivotStoreReadOnly
            } -WarningVariable warned -WarningAction SilentlyContinue
            "$warned" | Should -Match 'script:token'
            "$warned" | Should -Match 'global:PivotStoreCount'
            & $script:module { param($s) Invoke-UDPivotStoreBlock -Store $s -Name Get -Request ([pscustomobject]@{}) } $store | Should -Be @('new', 2)
            $script:token | Should -BeNullOrEmpty
            $global:PivotStoreCount | Should -Be 1
        }
        finally { Remove-Variable -Name PivotStoreCount, PivotStoreReadOnly -Scope Global }
        # no trace of a $global: variable in the runspace of the event
        $shell = [powershell]::Create()
        $null = $shell.AddScript({ param($Path, $Store) $null = & (Import-Module $Path -PassThru) { param($s) Invoke-UDPivotStoreBlock -Store $s -Name Get -Request ([pscustomobject]@{}) } $Store; [bool](Get-Variable -Name PivotStoreCount, PivotStoreReadOnly -Scope Global -ErrorAction Ignore) }).AddArgument($script:path).AddArgument($store)
        $shell.Invoke() | Should -Be $false
        $shell.Dispose()
    }
}
