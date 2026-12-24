---
title: A template store on your own storage
description: "New-UDPivotTemplateStore keeps the views of New-UDPivotReport on your own storage: what the script blocks get, return and see of the app, with examples for SQL Server, Valkey and S3."
---

# A template store on your own storage: `New-UDPivotTemplateStore`

When views belong in a database, a cache or object storage, write how one is stored; the module does
the rest - who may do what, the checks of names and views, the limits and the view file. Each script
block gets one argument, `$Request`:

| Script block | `$Request` | Returns |
| --- | --- | --- |
| `-Get` | `Scope` (`user` or `shared`), `User` (`$null` for shared), `UserKey` (a hash of the user name, safe in keys and file names; also `$null` for shared) | The stored views: view file texts (the `Json` of a save), objects with `Json` and `FileName` (where the view is stored), or objects with `Name` and `View` |
| `-Save` | `Scope`, `User`, `UserKey`, `Name` (checked), `FileName`, `Key` (`users/<UserKey>/<FileName>` or `shared/<FileName>`), `Json` (the view file to store), `View` (the checked view) | Nothing; store `Json` under `FileName`, replacing what is there |
| `-Delete` | `Scope`, `User`, `UserKey`, `Name`, `FileName`, `Key` | Nothing. Without `FileName` from `-Get`, `Key` is the key a save of this name would use. It may not exist in your storage; `-Delete` must then succeed without an error (as `DELETE`, `HDEL` and S3 do) |
| `-Publish` (optional) | As `-Save`, with `Scope` `shared` and `User` the publisher | Nothing; without it, publishing calls `-Save` with `Scope` `shared` |

Saving a name the scope has replaces that view: the module finds it in what `-Get` returns (same name, same
case) and passes its `FileName`, so `-Save` writes over it. A new name gets a `FileName` no stored view has,
`<name>-<hash>.pivotkit.json`.

Return `FileName` from `-Get` (objects with `FileName` and `Json`). Without it the module assumes the
`FileName` a save of the name gives. A view stored under another one, such as by hand, is then not found
again: the next save adds a second entry, and a delete leaves the first.

After a save the module also removes a copy of the view under another `FileName`. A `-Delete` that fails
there is a warning in the app's log, not an error.

The lock the module holds while it lists and writes is for one machine. With several PSU nodes, two saves of a
new name at the same moment can both add it: give the storage a unique key on scope, user and `FileName`
(the SQL Server example's primary key), so the second replaces the first.

Throw a text to refuse (`throw 'Not on weekends.'`); the reader sees it. An error of a .NET method
(a database that is down) goes to the app's log instead, and the reader reads a general text. A report lists
only the views made for its `-SourceId` and those that name no data, so one store serves several reports.
What `-Get` returns is checked again, like a file.

## What a script block sees { #script-blocks }

PSU runs the page and each event of each reader in a runspace of its own, and every call runs a copy of the
script block there. The copy gets the app's variables and functions that the block names, also those its
helper blocks and functions use, taken when `New-UDPivotTemplateStore` runs:

- Make the store once, in the app script and not in a page's content, and after the variables and functions
  it uses. A value assigned later is not seen: the variable is `$null` in the block. A function defined later
  is not found, with a warning, unless a block imports a module or runs a file, which may bring it.
- A variable a block assigns is gone after the call, also a `$script:` or `$global:` one it names.
  `New-UDPivotTemplateStore` warns when a block does so with a variable of the app. What a module sets when it
  loads stays, as do `$env:` variables, `function global:`, static properties of a class and a global variable
  the block sets without its name in `$global:name` or `-Scope Global`, such as with splatted parameters.
- Objects are shared, not copied: what one call writes into one, all readers' calls see. Keep what belongs to a
  call in the block, and what belongs to a reader in a `ConcurrentDictionary` with a key of its own for each.
  `New-UDPivotTemplateStore` warns when a block writes `$table.name = 1`, `$table['name'] = 1` or `$list.Add(1)`,
  but not for a synchronized or concurrent collection, a method of another object, or a write like `$table.a.b = 1`.
- A hashtable, array, list, dictionary or `[pscustomobject]` that holds script blocks is the exception: each
  call gets a copy of it, with a warning when a block writes straight into it. Other objects in it stay shared. Put the script blocks in before you make the
  store: one added later does not get the app's variables, runs in the app, or stops the call with an error.
- Names must stand in the code as `$name`, as a command or as `[Class]`. `Get-Variable -Name name`,
  `& $name` with a text and `New-Object` with the name of a class find nothing of the app. The methods of
  a class find the app's variables and functions when the class stands in the same file as the block.
- Open a database connection inside the block, and import a module there when PowerShell does not find it. `$Secret:` and `$env:`
  are read at the call.
- The reader is `$Request.User`. `$User`, `$Roles`, `$Headers` and the others PSU sets for each reader are `$null` in
  a store made in the app script, with a warning. In a page's content, making the store stops with an error.

`New-UDPivotTemplateStore` also stops with an error for what cannot be copied:

| The script blocks use | What to do |
| --- | --- |
| an object with PowerShell code of its own: an instance of a class with methods, an object with a `ScriptMethod`, a method kept in a variable, a script block as a delegate, what `Get-Command` returns | Make the object inside the block, mark its class with `[NoRunspaceAffinity()]`, or call the function by its name |
| a class with methods in another way than `[Class]::new()`: a static method, the class as a value, a static property that holds such an object or a script block | Mark the class with `[NoRunspaceAffinity()]`, or make the object inside the block |
| a script block in a `ConcurrentDictionary`, a synchronized hashtable, a tuple, a `[ref]` or a property added to a .NET object | Keep script blocks in variables, hashtables, arrays, lists, dictionaries and `[pscustomobject]` |
| a variable that holds more than 10,000 nested objects | Read the data inside the block |
| two variables of one name, one of a function and one of `$script:` | Rename one |

A function of your own module may make the store with script blocks of the app. The blocks then find the
app's global variables and functions, and local variables of the function that calls the module.
`New-UDPivotTemplateStore` warns about a name it does not find; define such a function with `function global:`.

The store object does not hold the values it took, so an app that writes it out shows no secret.

## Examples

The examples below are sketches with no dependency of this module; check them against your own
servers and the current documentation of the modules they use.

### SQL Server

A table `PivotViews (Scope nvarchar(10), UserKey nvarchar(24), FileName nvarchar(100), Json nvarchar(max))`
with a primary key on `(Scope, UserKey, FileName)`; shared views have an empty `UserKey`. Every
value goes in as a parameter, never into the query text.

```powershell
$connectionString = $Secret:PivotViewsDb   # a PSU secret
$run = {
    param([string]$Query, [hashtable]$Parameters)
    $connection = [Microsoft.Data.SqlClient.SqlConnection]::new($connectionString)
    try {
        $connection.Open()
        $command = $connection.CreateCommand()
        $command.CommandText = $Query
        foreach ($p in $Parameters.GetEnumerator()) { [void]$command.Parameters.AddWithValue($p.Key, [string]$p.Value) }
        $reader = $command.ExecuteReader()
        # Get reads FileName and Json; MERGE and DELETE return no rows
        while ($reader.Read()) { [pscustomobject]@{ FileName = $reader.GetString(0); Json = $reader.GetString(1) } }
    }
    finally { $connection.Dispose() }
}
$store = New-UDPivotTemplateStore -Get {
    param($Request)
    & $run 'SELECT FileName, Json FROM PivotViews WHERE Scope = @Scope AND UserKey = @UserKey ORDER BY FileName' @{ '@Scope' = $Request.Scope; '@UserKey' = "$($Request.UserKey)" }
} -Save {
    param($Request)
    & $run @'
MERGE PivotViews AS t USING (SELECT @Scope AS Scope, @UserKey AS UserKey, @FileName AS FileName) AS s
ON t.Scope = s.Scope AND t.UserKey = s.UserKey AND t.FileName = s.FileName
WHEN MATCHED THEN UPDATE SET Json = @Json
WHEN NOT MATCHED THEN INSERT (Scope, UserKey, FileName, Json) VALUES (@Scope, @UserKey, @FileName, @Json);
'@ @{ '@Scope' = $Request.Scope; '@UserKey' = "$($Request.UserKey)"; '@FileName' = $Request.FileName; '@Json' = $Request.Json }
} -Delete {
    param($Request)
    & $run 'DELETE FROM PivotViews WHERE Scope = @Scope AND UserKey = @UserKey AND FileName = @FileName' @{ '@Scope' = $Request.Scope; '@UserKey' = "$($Request.UserKey)"; '@FileName' = $Request.FileName }
}
```

### Valkey or Redis

One hash per scope and user (`pivot:users:<UserKey>`, `pivot:shared`), the file name as the field.
The sketch calls `valkey-cli` (or `redis-cli` 6.2 or later), which must be on the PSU server; a .NET client such as
StackExchange.Redis works the same way. The CLI prints one value per line, so each view is stored as one line of JSON.

```powershell
$cli = { param([string[]]$Arguments)
    & valkey-cli -h 'valkey.example.org' --no-auth-warning -e @Arguments
    if ($LASTEXITCODE) { throw 'The storage does not answer.' }
}
$hash = { param($Request) if ($Request.Scope -eq 'shared') { 'pivot:shared' } else { 'pivot:users:' + $Request.UserKey } }
$store = New-UDPivotTemplateStore -Get {
    param($Request)
    & $cli @('--raw', 'HVALS', (& $hash $Request)) | Where-Object { $_ }
} -Save {
    param($Request)
    & $cli @('HSET', (& $hash $Request), $Request.FileName, ($Request.Json -replace '\r?\n\s*', '')) | Out-Null
} -Delete {
    param($Request)
    & $cli @('HDEL', (& $hash $Request), $Request.FileName) | Out-Null
}
```

### S3 (RustFS, MinIO, AWS)

One object per view under `pivot-views/` + `$Request.Key`, with the AWS.Tools.S3 module and an
S3-compatible endpoint (RustFS, MinIO) or AWS itself. Credentials come from the PSU service
account's AWS profile or a PSU secret, never from the script. Some S3-compatible servers need
path-style addresses: see the AWS.Tools documentation for your version.

```powershell
$s3 = @{ BucketName = 'psu-data'; EndpointUrl = 'https://s3.example.org' }
$store = New-UDPivotTemplateStore -Get {
    param($Request)
    Import-Module AWS.Tools.S3
    $prefix = if ($Request.Scope -eq 'shared') { 'pivot-views/shared/' } else { 'pivot-views/users/{0}/' -f $Request.UserKey }
    foreach ($object in Get-S3Object @s3 -Prefix $prefix) {
        $file = [System.IO.Path]::GetTempFileName()
        try {
            Read-S3Object @s3 -Key $object.Key -File $file | Out-Null
            Get-Content -LiteralPath $file -Raw
        }
        finally { Remove-Item -LiteralPath $file -ErrorAction Ignore }
    }
} -Save {
    param($Request)
    Import-Module AWS.Tools.S3
    Write-S3Object @s3 -Key ('pivot-views/' + $Request.Key) -Content $Request.Json -ContentType 'application/json'
} -Delete {
    param($Request)
    Import-Module AWS.Tools.S3
    Remove-S3Object @s3 -Key ('pivot-views/' + $Request.Key) -Force | Out-Null
}
```
