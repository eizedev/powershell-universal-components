function Register-UDPivotTemplateStore {
    <#
    .SYNOPSIS
        Keeps a report's store and settings for the event handlers the module registers, and returns
        the key the handlers find them under.
    .PARAMETER Settings
        Store, AdminRole, SourceId, SourceName, SchemaUrl and the app and report it belongs to.
    .EXAMPLE
        $key = Register-UDPivotTemplateStore -Settings $settings
    .OUTPUTS
        System.String
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param([Parameter(Mandatory)][hashtable]$Settings)
    # the same report with the same settings gets the same key on every render; the entry is replaced,
    # so the latest settings are the ones the handlers use
    $identity = [ordered]@{
        App        = $Settings.App
        Report     = $Settings.Report
        Kind       = $Settings.Store.Kind
        Path       = $Settings.Store.Path
        # a custom store made anew for each page has values of its own: a page keeps to its store
        Store      = $Settings.Store.Id
        Max        = '{0}/{1}' -f $Settings.Store.MaxUserViews, $Settings.Store.MaxSharedViews
        AdminRole  = @($Settings.AdminRole) -join [char]1
        SourceId   = $Settings.SourceId
        SourceName = $Settings.SourceName
        SchemaUrl  = $Settings.SchemaUrl
    }
    $key = Get-UDPivotSha256 -Text (ConvertTo-Json -InputObject $identity -Compress) -Length 32
    $registry = Get-UDPivotStoreRegistry
    $entry = [pscustomobject]@{ Settings = $Settings; Updated = [datetime]::UtcNow }
    $registry[$key] = $entry
    # reports with a store created per render (a new key each time)
    while ($registry.Count -gt $Script:MaxStoreRegistryEntries) { $removed = $null; [void]$registry.TryRemove((Get-UDPivotStoreRegistryExcess), [ref]$removed) }
    $key
}
