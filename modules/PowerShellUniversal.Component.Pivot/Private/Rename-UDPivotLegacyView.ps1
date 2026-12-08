function Rename-UDPivotLegacyView {
    <#
    .SYNOPSIS
        Moves the views of a store's scope that are stored under a file name of version 0.1.0 to the
        file name of this version, and returns the stored views afterwards.
    .DESCRIPTION
        Version 0.1.0 named a view's file after a hash of the name in lower case (Get-UDPivotViewFileName
        -Legacy); the release in $Script:LegacyFileNamesEnd stops supporting those names. Listing a scope
        calls this function, so one load of a report moves the old views of the scope: under the store's
        lock, each one goes to the name a save of it gives (Get-UDPivotViewFileName), with a warning in
        the app's log that names both files. A file store renames the file; a custom store saves the view
        under the new name and deletes the old one. A view already stored under the new name (a clash)
        keeps both and warns: nothing is overwritten. A store that fails here is a warning: the views
        stay listed as they are.
    .PARAMETER Context
        The result of New-UDPivotStoreContext.
    .PARAMETER All
        The stored views of the scope (Get-UDPivotStoredView).
    .PARAMETER LockName
        The lock of the store (Invoke-UDPivotTemplateStore).
    .EXAMPLE
        $all = @(Rename-UDPivotLegacyView -Context $context -All $all -LockName $lockName)
    .OUTPUTS
        PSCustomObject: the stored views of the scope, as Get-UDPivotStoredView returns them.
    #>
    # a step of listing that moves a file to its current name; it never overwrites, so no ShouldProcess
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    [OutputType([pscustomobject])]
    param(
        [Parameter(Mandatory)][pscustomobject]$Context,
        [AllowEmptyCollection()][object[]]$All,
        [Parameter(Mandatory)][string]$LockName
    )
    if (-not @($All | Where-Object { $_.Legacy }).Count) { return $All }
    try {
        Invoke-UDPivotStoreLock -Name $LockName -ScriptBlock {
            # read again under the lock: a save may have moved a view since
            $stored = @(Get-UDPivotStoredView -Context $Context)
            foreach ($entry in @($stored | Where-Object { $_.Legacy })) {
                $target = Get-UDPivotViewFileName -Name $entry.Name -SourceId $entry.SourceId
                $clash = @($stored | Where-Object { $_ -ne $entry -and $_.Files -contains $target }).Count -or
                    ($Context.Store.Kind -eq 'File' -and (Test-Path -LiteralPath (Join-Path $Context.Folder $target)))
                if (-not $clash -and $Context.Store.Kind -eq 'File') {
                    # Move without overwrite: a file that appeared since is a clash, never replaced
                    try { [System.IO.File]::Move((Join-Path $Context.Folder $entry.Legacy), (Join-Path $Context.Folder $target), $false) }
                    catch [System.IO.IOException] { $clash = $true }
                }
                if ($clash) {
                    Write-Warning ('Pivot template store: the view file {0} has a file name of version 0.1.0, which version {1} no longer supports, and {2} exists already; both are kept. Remove the one you do not need.' -f $entry.Legacy, $Script:LegacyFileNamesEnd, $target)
                    continue
                }
                if ($Context.Store.Kind -ne 'File') {
                    # the view file as a save writes it, with what the stored one says about itself, so
                    # the next listing finds it written by this version
                    $read = ConvertFrom-UDPivotViewFile -InputObject $entry.Entry
                    $raw = if ($entry.Entry -is [string]) { ConvertFrom-Json -InputObject $entry.Entry -Depth $Script:MaxViewFileDepth } else { $entry.Entry }
                    $created = Get-UDPivotEntryValue -InputObject $raw -Name 'createdAt'
                    $schema = Get-UDPivotSchemaUrl
                    $schemaArgument = if ($schema) { @{ SchemaUrl = Resolve-UDPivotSchemaUrl -SchemaUrl $schema -WithoutRequest } } else { @{} }
                    $json = ConvertTo-UDPivotViewFile -View $read.View -Name $read.Name -Description $read.Description -SourceId $entry.SourceId -SourceName $(if ($read.Source) { $read.Source.name }) -CreatedAt ($created -as [datetime]) @schemaArgument
                    Write-UDPivotStoredView -Context $Context -FileName $target -Json $json -View $read.View
                    Clear-UDPivotStoredCopy -Context $Context -Found @($entry) -All $stored -Name $entry.Legacy -Keep $target
                }
                Write-Warning ('Pivot template store: renamed the view file {0} to {1}; version {2} no longer supports file names of version 0.1.0.' -f $entry.Legacy, $target, $Script:LegacyFileNamesEnd)
            }
        }
    }
    catch {
        Write-Warning ('Pivot template store: views under a file name of version 0.1.0 not renamed: {0}' -f $_.Exception.Message)
        return $All
    }
    @(Get-UDPivotStoredView -Context $Context)
}
