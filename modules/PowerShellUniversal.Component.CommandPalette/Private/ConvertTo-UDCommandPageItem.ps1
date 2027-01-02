function ConvertTo-UDCommandPageItem {
    <#
    .SYNOPSIS
        The pages of an app as entries of the palette.
    .DESCRIPTION
        Takes what New-UDPage returns, or any object or hashtable with Name and Url, and on request Description, Icon,
        Keywords, Section and Role. A page with a variable in its address, such as /servers/:name, has no address to open and is left out.
    .PARAMETER InputObject
        The pages, or a script block that returns them.
    .PARAMETER Section
        The heading for pages that name none.
    .EXAMPLE
        ConvertTo-UDCommandPageItem -InputObject $pages -Section 'Pages'
    .OUTPUTS
        System.Collections.Hashtable[]
    #>
    [CmdletBinding()]
    [OutputType([hashtable[]])]
    param([AllowNull()][object]$InputObject, [Parameter(Mandatory)][string]$Section)
    if ($InputObject -is [scriptblock]) { $InputObject = & (Get-UDCommandScript -Script $InputObject) }
    $items = foreach ($given in $InputObject) {
        if ($null -eq $given) { continue }
        # the same way for objects and for dictionaries, which may tell role from Role
        $pairs = if ($given -is [System.Collections.IDictionary]) { foreach ($one in $given.GetEnumerator()) { @{ Name = [string]$one.Key; Value = $one.Value } } } else { foreach ($one in $given.PSObject.Properties) { @{ Name = $one.Name; Value = $one.Value } } }
        $filled = @($pairs | Where-Object { @($_.Value | Where-Object { $_ }).Count })
        $page = @{}
        foreach ($one in $filled) { $page[$one.Name] = $one.Value }
        $url = ([string]$page['Url']).Trim()
        $name = [string]$page['Name']
        if (-not $url -or -not $name) { Write-Warning ('Command palette: a page without a name or an address is left out ({0}{1}).' -f $name, $url); continue }
        $isApp = $url -notmatch '^https?://'
        if ($url -match '/:' -or ($isApp -and $url -match '\*')) { continue }
        $entry = @{ Text = $name; Href = $(if ($isApp) { '/' + $url.TrimStart('/') } else { $url }); Section = $Section }
        foreach ($key in 'Description', 'Icon', 'Keywords', 'Section') { if ($page[$key]) { $entry[$key] = $page[$key] } }
        $role = Get-UDCommandPageRole -Page $filled
        if ($role.Wrong) { Write-Warning ('Command palette: the page "{0}" is left out unless an entry with its address sets -Role: it has {1} in place of Role' -f $name, $role.Wrong) }
        if ($role.Role) { $entry.Role = $role.Role }
        $entry
    }
    , (Get-UDCommandItem -InputObject @($items))
}
