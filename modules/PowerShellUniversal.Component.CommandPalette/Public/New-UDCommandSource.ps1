function New-UDCommandSource {
    <#
    .SYNOPSIS
        One place a command palette searches in, such as the servers, the people or the tickets.
    .DESCRIPTION
        Use it in -Sources of New-UDCommandPalette. Each source has a heading of its own and answers on its own: a slow one
        does not hold up the others.
    .PARAMETER Name
        What the reader sees as the heading, such as Servers.
    .PARAMETER OnSearch
        Finds the hits. $EventData has Search, Page and PageSize, as in New-UDTable. Page is 0 in this version. It returns
        entries from New-UDCommandItem, or Out-UDCommandData with the total. The text comes from the reader: never put it
        into a query or a command as it is.
    .PARAMETER Prefix
        A short word that searches only here: with srv, the reader types srv:web. It cannot begin with ?, which opens the help.
    .PARAMETER Description
        What the reader finds here and by what, such as 'By name, site or IP address'. Shown in the help, and below the empty
        field once the reader chose the source or typed its prefix.
    .PARAMETER Examples
        Texts to search for here, such as 'web', '192.0.2.12'. They stand below the description, and a click searches for one.
    .PARAMETER Icon
        An icon from New-UDIcon, for the entry that opens this source.
    .PARAMETER MinSearchLength
        How many characters start a search while typing: 3 without it. With fewer, Enter starts it.
    .PARAMETER PageSize
        How many hits to show: 10 without it.
    .PARAMETER Role
        The PSU roles that may search here. Any of them is enough.
    .PARAMETER PrefixOnly
        Searches here only after the reader typed the prefix or chose the source.
    .EXAMPLE
        New-UDCommandSource -Name 'Services' -Prefix 'svc' -OnSearch {
            Get-Service -Name "*$([WildcardPattern]::Escape($EventData.Search))*" | Select-Object -First $EventData.PageSize |
                ForEach-Object { New-UDCommandItem -Text $_.Name -Description $_.Status }
        }
    .OUTPUTS
        System.Collections.Hashtable
    #>
    # returns a hashtable; changes no state
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    [OutputType([hashtable])]
    param(
        [Parameter(Mandatory, Position = 0)][ValidateNotNullOrEmpty()][string]$Name,
        [Parameter(Mandatory, Position = 1)][Endpoint]$OnSearch,
        [ValidatePattern('^[^\s:?][^\s:]*\z', ErrorMessage = 'The prefix "{0}" does not work: it has no spaces and no colon, and does not begin with ?, which opens the help.')][string]$Prefix,
        [string]$Description,
        [string[]]$Examples,
        [object]$Icon,
        [ValidateRange(1, 100)][int]$MinSearchLength,
        [ValidateRange(1, 100)][int]$PageSize = 10,
        [ValidateNotNullOrEmpty()][string[]]$Role,
        [switch]$PrefixOnly
    )
    $source = @{ part = 'commandSource'; name = $Name; onSearch = $OnSearch; pageSize = $PageSize; prefixOnly = [bool]$PrefixOnly; variables = Get-UDCommandVariable -Script ([string]$OnSearch.GetScriptBlock()) -Cmdlet $PSCmdlet }
    foreach ($parameter in 'Prefix', 'Description', 'Examples', 'Icon', 'MinSearchLength', 'Role') {
        if ($PSBoundParameters.ContainsKey($parameter)) { $source[(ConvertTo-PSUComponentPropName $parameter)] = $PSBoundParameters[$parameter] }
    }
    $source
}
