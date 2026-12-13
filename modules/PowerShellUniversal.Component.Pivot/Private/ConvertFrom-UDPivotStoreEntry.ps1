function ConvertFrom-UDPivotStoreEntry {
    <#
    .SYNOPSIS
        One entry a custom store's Get returned, as a checked view with the place it is stored.
    .DESCRIPTION
        File is where the view is stored: the FileName Get returns, else the one a save gives it, so a
        save over it replaces it in place.
    .PARAMETER Entry
        A view file as text, or an object with Json (or itself a view file) and FileName.
    .EXAMPLE
        ConvertFrom-UDPivotStoreEntry -Entry @{ Json = $json; FileName = 'sales.pivotkit.json' }
    .OUTPUTS
        PSCustomObject with Name, View, File and SourceId. Throws on an entry that is no view file.
    #>
    [CmdletBinding()]
    [OutputType([pscustomobject])]
    param([Parameter(Mandatory)][object]$Entry)
    $source = if ($Entry -is [string]) { $Entry } else {
        $json = Get-UDPivotEntryValue -InputObject $Entry -Name 'Json'
        if ($json -is [string]) { $json } else { $Entry }
    }
    $read = ConvertFrom-UDPivotViewFile -InputObject $source
    $sourceId = if ($read.Source) { $read.Source.id }
    $stored = if ($Entry -isnot [string]) { Get-UDPivotEntryValue -InputObject $Entry -Name 'FileName' }
    $named = $stored -is [string] -and $stored -match '^[^\\/\p{Cc}]{1,255}$' -and $stored -notin '.', '..'
    $file = if ($named) { $stored } else { Get-UDPivotViewFileName -Name $read.Name -SourceId $sourceId }
    [pscustomobject]@{ Name = $read.Name; View = $read.View; File = $file; SourceId = $sourceId }
}
