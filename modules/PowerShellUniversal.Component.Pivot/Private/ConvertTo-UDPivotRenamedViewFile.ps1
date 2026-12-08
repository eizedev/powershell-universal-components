function ConvertTo-UDPivotRenamedViewFile {
    <#
    .SYNOPSIS
        The view file a custom store gets when a view under a file name of version 0.1.0 moves to its
        current name: the file as a save writes it, with what the stored one says about itself.
    .DESCRIPTION
        Keeps the name, description, source, createdAt and the view of the stored file; $schema is the
        default a shared view gets (no origin of a request), and generator names this version, so the
        next listing finds the view written by it. Version 0.1.0 wrote no extensions.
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
    $raw = if ($Entry.Entry -is [string]) { ConvertFrom-Json -InputObject $Entry.Entry -Depth $Script:MaxViewFileDepth } else { $Entry.Entry }
    $created = Get-UDPivotEntryValue -InputObject $raw -Name 'createdAt'
    $schema = Get-UDPivotSchemaUrl
    $schemaArgument = if ($schema) { @{ SchemaUrl = Resolve-UDPivotSchemaUrl -SchemaUrl $schema -WithoutRequest } } else { @{} }
    ConvertTo-UDPivotViewFile -View $read.View -Name $read.Name -Description $read.Description -SourceId $Entry.SourceId -SourceName $(if ($read.Source) { $read.Source.name }) -CreatedAt ($created -as [datetime]) @schemaArgument
}
