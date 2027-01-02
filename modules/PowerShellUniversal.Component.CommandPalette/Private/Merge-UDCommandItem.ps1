function Merge-UDCommandItem {
    <#
    .SYNOPSIS
        The app's own entries and its pages as one list. An entry with the address of a page adds to that page.
    .DESCRIPTION
        What the entry sets wins. What it leaves out, such as the role, stays as the page has it. A second entry with that address stands on its own.
    .PARAMETER Page
        The pages from ConvertTo-UDCommandPageItem.
    .PARAMETER Item
        The app's own entries.
    .EXAMPLE
        Merge-UDCommandItem -Page $pages -Item $items
    .OUTPUTS
        System.Collections.Hashtable[]
    #>
    [CmdletBinding()]
    [OutputType([hashtable[]])]
    param([Parameter(Mandatory)][AllowEmptyCollection()][hashtable[]]$Page, [Parameter(Mandatory)][AllowEmptyCollection()][hashtable[]]$Item)
    $byAddress = @{}
    # an address of the app may have been written without its first slash, which the browser would not open
    $fullOf = { param([string]$Address) $text = $Address.Trim(); if ($text -match '^https?://') { $text } else { '/' + $text.TrimStart('/') } }
    $merged = [System.Collections.Generic.List[hashtable]]::new()
    foreach ($one in $Page) {
        $copy = $one.Clone()
        $merged.Add($copy)
        $key = (& $fullOf $copy.href).TrimEnd('/')
        # of two pages with one address, the one with a role counts
        if ($copy.role -or -not $byAddress[$key]) { $byAddress[$key] = @{ Entry = $copy; Added = $false } }
    }
    foreach ($one in $Item) {
        $address = if ($one.href) { & $fullOf $one.href }
        $known = if ($address) { $byAddress[$address.TrimEnd('/')] }
        if (-not $known) { $merged.Add($one); continue }
        $entry = if ($known.Added) { @{} } else { $known.Entry }
        if ($known.Added) { $merged.Add($entry) }
        $known.Added = $true
        foreach ($key in $one.PSBase.Keys) { $entry[$key] = $one[$key] }
        $entry.href = $address
    }
    , $merged.ToArray()
}
