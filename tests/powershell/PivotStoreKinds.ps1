# The template stores the store tests run against, by $Kind: the file store (File), a custom store
# whose Get returns FileName and Json (Custom), and one whose Get returns only the Json (CustomJsonOnly,
# the Valkey and S3 sketches). Dot-sourced in a BeforeEach that has $Kind, $script:module, $script:view
# and $script:newFolder; sets the $script: variables the tests use.

$script:folder = & $script:newFolder
# the custom store keeps view files in memory by Key, and Get returns where each one is stored
$script:data = [System.Collections.Generic.Dictionary[string, string]]::new()
$data = $script:data
# every Save and Delete of the custom store: key and name
$script:writes = [System.Collections.Generic.List[string]]::new()
$writes = $script:writes
$withFileName = $Kind -eq 'Custom'
$script:store = if ($Kind -eq 'File') { New-UDPivotFileTemplateStore -Path $script:folder } else {
    New-UDPivotTemplateStore -Get {
        param($Request)
        $prefix = if ($Request.Scope -eq 'shared') { 'shared/' } else { 'users/{0}/' -f $Request.UserKey }
        foreach ($k in @($data.Keys | Where-Object { $_.StartsWith($prefix) } | Sort-Object)) {
            if ($withFileName) { [pscustomobject]@{ FileName = $k.Substring($prefix.Length); Json = $data[$k] } } else { $data[$k] }
        }
    }.GetNewClosure() -Save { param($Request) $writes.Add("save $($Request.Key) $($Request.Name)"); $data[$Request.Key] = $Request.Json }.GetNewClosure() -Delete { param($Request) $writes.Add("delete $($Request.Key) $($Request.Name)"); $null = $data.Remove($Request.Key) }.GetNewClosure()
}
$script:invoke = { param([hashtable]$Arguments) & $script:module { param($a) Invoke-UDPivotTemplateStore @a } $Arguments }
$script:save = { param($Name, $View = $script:view, $User = 'alex', $SourceId = 'tickets') & $script:invoke @{ Store = $script:store; Action = 'Save'; Scope = 'user'; UserName = $User; Name = $Name; View = $View; SourceId = $SourceId } }
$script:names = { param($User = 'alex', $SourceId = 'tickets') @(& $script:invoke @{ Store = $script:store; Action = 'List'; Scope = 'user'; UserName = $User; SourceId = $SourceId } | ForEach-Object Name | Sort-Object -CaseSensitive) }
# what is stored: file names of the file store, keys of the custom store
$script:stored = {
    if ($Kind -eq 'File') { @(Get-ChildItem -LiteralPath $script:folder -Recurse -File -ErrorAction SilentlyContinue | ForEach-Object { [System.IO.Path]::GetRelativePath($script:folder, $_.FullName) -replace '\\', '/' }) }
    else { @($script:data.Keys) }
}
$script:readStored = { param($Key) if ($Kind -eq 'File') { Get-Content -LiteralPath (Join-Path $script:folder $Key) -Raw } else { $script:data[$Key] } }
# puts a view file where an older version or a hand placed it
$script:place = {
    param($Key, $Json)
    if ($Kind -eq 'File') { $path = Join-Path $script:folder $Key; $null = New-Item -ItemType Directory -Path (Split-Path $path) -Force; Set-Content -LiteralPath $path -Value $Json -NoNewline }
    else { $script:data[$Key] = $Json }
}
$script:userKey = { param($User = 'alex') & $script:module { param($u) Get-UDPivotSha256 -Text $u -Length 24 } $User }
# a view file as version 0.1.0 wrote it, at the key 0.1.0 gave it (a hash of the name in lower case)
$script:placeLegacy = {
    param($Name, $View = $script:view, $Folder = ('users/{0}' -f (& $script:userKey)))
    $key = '{0}/{1}' -f $Folder, (& $script:module { param($n) Get-UDPivotViewFileName -Name $n -SourceId 'tickets' -Legacy } $Name)
    $json = (ConvertTo-UDPivotViewFile -View $View -Name $Name -SourceId 'tickets' -Description 'Kept as it was' -CreatedAt ([datetime]'2026-11-08T10:00:00Z').ToUniversalTime()) -replace '("generator": \{\s*"name": "PowerShellUniversal\.Component\.Pivot",\s*"version": )"[^"]*"', '$1"0.1.0"'
    $json | Should -Match '"version": "0\.1\.0"'
    & $script:place $key $json
    $key
}
$script:other = @{ rows = @('Team'); cols = @('Hours'); values = @(@{ field = 'Hours'; agg = 'count' }) }
