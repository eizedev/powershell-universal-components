function ConvertTo-UDPivotRenamedViewFile {
    <#
    .SYNOPSIS
        The view file a custom store gets when a view under a file name of version 0.1.0 moves to its
        current name.
    .DESCRIPTION
        A file as -Get returned it, unchanged, unless version 0.1.0 wrote it: then the file as a save
        writes it, with the name, description, source, createdAt and view of the stored one (0.1.0 wrote
        no extensions), $schema the default a shared view gets (no origin of a request) and generator
        this version, so the next listing of a store whose -Get returns only the Json finds it renamed.
    .PARAMETER Entry
        A stored view of Get-UDPivotStoredView from a custom store (with Entry, the file as -Get
        returned it, and SourceId).
    .EXAMPLE
        $json = ConvertTo-UDPivotRenamedViewFile -Entry $entry
    .OUTPUTS
        System.String
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param([Parameter(Mandatory)][pscustomobject]$Entry)
    $read = ConvertFrom-UDPivotViewFile -InputObject $Entry.Entry
    $version = $null
    $byOld = $read.Generator -and $read.Generator.name -ceq 'PowerShellUniversal.Component.Pivot' -and [version]::TryParse([string]$read.Generator.version, [ref]$version) -and $version -lt [version]'0.2.0'
    if ($Entry.Entry -is [string] -and -not $byOld) { return $Entry.Entry }
    $raw = if ($Entry.Entry -is [string]) { ConvertFrom-Json -InputObject $Entry.Entry -Depth $Script:MaxViewFileDepth } else { $Entry.Entry }
    $created = Get-UDPivotEntryValue -InputObject $raw -Name 'createdAt'
    $schema = Get-UDPivotSchemaUrl
    $schemaArgument = if ($schema) { @{ SchemaUrl = Resolve-UDPivotSchemaUrl -SchemaUrl $schema -WithoutRequest } } else { @{} }
    ConvertTo-UDPivotViewFile -View $read.View -Name $read.Name -Description $read.Description -SourceId $Entry.SourceId -SourceName $(if ($read.Source) { $read.Source.name }) -CreatedAt ($created -as [datetime]) @schemaArgument
}
