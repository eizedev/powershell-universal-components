function New-UDPivotTemplateStore {
    <#
    .SYNOPSIS
        A template store on your own storage (a database, Valkey or Redis, S3): you write how a view is
        stored, the module does the rest.
    .DESCRIPTION
        For New-UDPivotReport -TemplateStore. The module decides who may do what (the signed-in user,
        -AdminRole for shared views, checked on the server), checks every name and view, applies the
        limits and writes the view file; the script blocks only store and load. Each gets one argument,
        $Request:

        - Get: Scope ('user' or 'shared'), User (the user name; $null for shared), UserKey (a hash of the
          user name, safe in a key or file name). Return the stored views: view file texts (the Json of
          a save), objects with Json and FileName (where it is stored), or objects with Name and View. The
          module checks each one again.
        - Save: Scope, User, UserKey, Name (checked), FileName, Key ('users/<UserKey>/<FileName>' or
          'shared/<FileName>'), Json (the view file to store) and View (the checked view). Store it under
          FileName, replacing what is there: for a name the scope has (the same characters in the same
          case, as pivotkit compares names) the module passes the FileName of that view, so a save
          replaces it; for a new name <slug>-<hash>.pivotkit.json that no stored view has.
        - Delete: Scope, User, UserKey, Name, FileName, Key.
        - Publish (optional): as Save with Scope 'shared' and User the publisher. Without it, publishing
          calls Save with Scope 'shared'.

        Throw to refuse: the reader sees the message.

        Each call runs a copy of the script block, in the runspace of the reader's page or event. It gets
        the app's variables and functions the block names, also through helper blocks and functions, with
        the values they have when this command runs: set them before. A variable a block assigns is gone
        after the call; an object is shared by all calls, not copied, unless it holds script blocks; other objects in it are shared. The reader is $Request.User, not $User. Import the modules a block uses inside it. This
        command stops with an error for the few things a copy cannot use; the docs page on a store of your own lists them.
    .PARAMETER Get
        Returns the views of one scope (and user).
    .PARAMETER Save
        Stores one view.
    .PARAMETER Delete
        Removes one view.
    .PARAMETER Publish
        Stores a shared view, when that differs from Save with Scope 'shared'.
    .PARAMETER MaxUserViews
        The most views a reader keeps. Default: 50.
    .PARAMETER MaxSharedViews
        The most shared views. Default: 200.
    .EXAMPLE
        # one file per view under a folder (the docs have SQL Server, Valkey and S3)
        $store = New-UDPivotTemplateStore -Get {
            param($Request)
            $folder = if ($Request.Scope -eq 'shared') { 'shared' } else { 'users/' + $Request.UserKey }
            Get-ChildItem -Path (Join-Path 'D:\PivotViews' $folder) -Filter '*.pivotkit.json' -ErrorAction Ignore |
                ForEach-Object { Get-Content -LiteralPath $_.FullName -Raw }
        } -Save {
            param($Request)
            $path = Join-Path 'D:\PivotViews' $Request.Key
            $null = New-Item -ItemType Directory -Force -Path (Split-Path -Parent $path)
            Set-Content -LiteralPath $path -Value $Request.Json
        } -Delete {
            param($Request)
            Remove-Item -LiteralPath (Join-Path 'D:\PivotViews' $Request.Key) -ErrorAction Ignore
        }
    .OUTPUTS
        System.Management.Automation.PSCustomObject (UDPivotTemplateStore)
    .LINK
        https://powershell-universal-components.eize.dev/pivot/own-store/
    #>
    # describes a store; changes nothing itself, so no ShouldProcess
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    [OutputType([pscustomobject])]
    param(
        [Parameter(Mandatory)][scriptblock]$Get,
        [Parameter(Mandatory)][scriptblock]$Save,
        [Parameter(Mandatory)][scriptblock]$Delete,
        [scriptblock]$Publish,
        [ValidateRange(1, 500)][int]$MaxUserViews = $Script:DefaultMaxUserViews,
        [ValidateRange(1, 500)][int]$MaxSharedViews = $Script:DefaultMaxSharedViews
    )
    # -ErrorVariable gets the error itself, not each step it took through the module
    $errorMark = Get-UDPivotErrorMark -Cmdlet $PSCmdlet
    trap { Reset-UDPivotErrorVariable -Mark $errorMark; throw $_ }
    $block = @{ Get = $Get; Save = $Save; Delete = $Delete }
    if ($Publish) { $block['Publish'] = $Publish }
    $code = Get-UDPivotStoreCode -Block $block -SessionState $PSCmdlet.SessionState
    $list = { ($args[0] | ForEach-Object { "`$$_" }) -join ', ' }
    if ($code.Assigned.Count) { Write-Warning ('New-UDPivotTemplateStore: the script blocks change {0}. Each call works on its own copy, so the app and the next call do not see the new value.' -f (& $list $code.Assigned)) }
    if ($code.Shared.Count) { Write-Warning ('New-UDPivotTemplateStore: the script blocks write to {0}, which all readers share: what one call writes, the others see. Make it inside the script block, or keep it in a ConcurrentDictionary with a key of its own for each reader ($Request.UserKey, which is $null for shared views).' -f ($code.Shared -join ', ')) }
    if ($code.Empty.Count) { Write-Warning ('New-UDPivotTemplateStore: the script blocks use {0}, which the app has not set here; empty in each call. The reader is $Request.User.' -f (& $list $code.Empty)) }
    if ($code.Missing.Count) { Write-Warning ('New-UDPivotTemplateStore: the script blocks call {0}, which is not found here. Define a function before the store is made, and with "function global:" when a function of a module makes the store; install a program on the PSU server.' -f ($code.Missing -join ', ')) }
    if ($code.Unread.Count) { Write-Warning ('New-UDPivotTemplateStore: the script blocks make objects of {0}, a class of another file. What its methods use of the app is not found there: pass it to the constructor.' -f ($code.Unread -join ', ')) }
    $id = [guid]::NewGuid().ToString('n')
    (Get-UDPivotStoreCodeTable).Add($id, $code)
    $store = [pscustomobject]@{
        PSTypeName     = 'UDPivotTemplateStore'
        Kind           = 'Custom'
        Path           = $null
        Id             = $id
        MaxUserViews   = $MaxUserViews
        MaxSharedViews = $MaxSharedViews
    }
    # PowerShell builds an object's type names when they are first read, and not safely for two pages that
    # do so at once: one of them would not know the store
    $null = $store.PSObject.TypeNames.Count
    $store
}
