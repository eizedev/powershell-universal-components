function Out-UDCommandData {
    <#
    .SYNOPSIS
        The answer of a search script, with how many hits there are in all and the page that shows them.
    .DESCRIPTION
        A search script may also return its entries as they are. Then the palette shows no number.
    .PARAMETER Data
        The entries from New-UDCommandItem.
    .PARAMETER TotalCount
        How many hits there are in all. Count only what the reader may see. The palette shows it only with hits, and not when a -Role hides one of them.
    .PARAMETER Href
        A page of the app, or a web address, that shows all hits. The palette offers it below the hits, under the same conditions as the total.
    .EXAMPLE
        $hits | Select-Object -First $EventData.PageSize | ForEach-Object { New-UDCommandItem -Text $_.Name } |
            Out-UDCommandData -TotalCount $hits.Count -Href "/servers?search=$([uri]::EscapeDataString($EventData.Search))"
    .OUTPUTS
        System.Collections.Hashtable
    #>
    [CmdletBinding()]
    [OutputType([hashtable])]
    param([Parameter(ValueFromPipeline)][AllowNull()][AllowEmptyCollection()][object[]]$Data, [ValidateRange(0, [int]::MaxValue)][int]$TotalCount, [string]$Href)
    begin { $items = [System.Collections.Generic.List[object]]::new() }
    process { foreach ($one in $Data) { if ($null -ne $one) { $items.Add($one) } } }
    end {
        $answer = @{ part = 'commandData'; items = $items.ToArray() }
        if ($PSBoundParameters.ContainsKey('TotalCount')) { $answer.totalCount = $TotalCount }
        if ($Href) { $answer.href = $Href }
        $answer
    }
}
