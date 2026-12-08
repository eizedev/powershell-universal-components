function Get-UDPivotDataSource {
    <#
    .SYNOPSIS
        The data a report shows, as its view files and links name it: pivotkit-react's source.
    .DESCRIPTION
        The id is -SourceId, else -Source with -Uri, else the report's storage key. The name is
        -SourceName, else -Label, else none. pivotkit asks before it loads a view made for another id.
    .PARAMETER Bound
        New-UDPivotReport's $PSBoundParameters.
    .PARAMETER StorageKey
        The key the browser keeps the reader's view under (-Id, or the one the module derives).
    .PARAMETER FromServer
        The report fetches its rows with -Uri.
    .EXAMPLE
        $dataSource = Get-UDPivotDataSource -Bound $PSBoundParameters -StorageKey $storageKey -FromServer:$fromServer
    .OUTPUTS
        System.Collections.Specialized.OrderedDictionary: id and, with a name, name.
    #>
    [CmdletBinding()]
    [OutputType([System.Collections.Specialized.OrderedDictionary])]
    param(
        [Parameter(Mandatory)][System.Collections.IDictionary]$Bound,
        [Parameter(Mandatory)][AllowEmptyString()][string]$StorageKey,
        [switch]$FromServer
    )
    $dataSource = [ordered]@{ id = if ($Bound['SourceId']) { $Bound['SourceId'] } elseif ($FromServer) { $Bound['Source'] } else { $StorageKey } }
    if ($Bound['SourceName']) { $dataSource['name'] = $Bound['SourceName'] } elseif ($Bound['Label']) { $dataSource['name'] = $Bound['Label'] }
    $dataSource
}
