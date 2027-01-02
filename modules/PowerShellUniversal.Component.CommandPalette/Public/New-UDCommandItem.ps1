function New-UDCommandItem {
    <#
    .SYNOPSIS
        An entry of a command palette: a page, an action, a hit of a search, or a group of more entries.
    .DESCRIPTION
        Use it in -Items of New-UDCommandPalette and in a search script.
        Choosing an entry opens its -Href, runs its -OnClick or shows its -Items.
    .PARAMETER Text
        What the reader sees and searches.
    .PARAMETER Name
        The entry's name for scripts, and what the browser remembers it by. Default: the text.
    .PARAMETER Description
        A second line. It is searched too.
    .PARAMETER Href
        A page of the app, such as /servers, or a web address, which opens in a new tab. Ctrl+Enter (Cmd+Enter on a Mac)
        opens both in a new tab.
    .PARAMETER Section
        The heading the entry stands under. A hit stands under the name of its source.
    .PARAMETER Keywords
        More words that find it.
    .PARAMETER Icon
        An icon from New-UDIcon.
    .PARAMETER Shortcut
        Keys that run it while the palette is closed, one after the other, such as 'g s'. They do nothing in a text field.
    .PARAMETER Role
        The PSU roles that may see and run it. Any of them is enough. It holds for its -Items too. Without the role the entry
        is not sent to the browser, and the server refuses to run it. The page behind -Href needs its own check.
    .PARAMETER Details
        Fields that help to tell entries apart, such as [ordered]@{ Owner = 'Web team'; Site = 'Berlin' }. Shown as text.
    .PARAMETER ConfirmText
        A question the reader answers with yes before anything happens.
    .PARAMETER OnClick
        Runs when the reader chooses it. $EventData has Name, Text and Parent, the entry it belongs to. The variables it names
        have the values of the moment the entry was made, so a loop over servers works.
    .PARAMETER Items
        More entries, or a script block that returns them. Choosing this entry then shows them.
    .EXAMPLE
        New-UDCommandItem -Text 'Servers' -Href '/servers' -Section 'Pages' -Keywords 'machines', 'hosts'
    .EXAMPLE
        New-UDCommandItem -Text 'Restart the service' -ConfirmText 'Restart the service now?' -OnClick { Show-UDToast -Message 'Restarting' }
    .OUTPUTS
        System.Collections.Hashtable
    #>
    # returns a hashtable; changes no state
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    [OutputType([hashtable])]
    param(
        [Parameter(Mandatory, Position = 0)][ValidateNotNullOrEmpty()][string]$Text,
        [ValidateNotNullOrEmpty()][string]$Name,
        [string]$Description,
        [string]$Href,
        [string]$Section,
        [string[]]$Keywords,
        [object]$Icon,
        [string]$Shortcut,
        [ValidateNotNullOrEmpty()][string[]]$Role,
        [object]$Details,
        [string]$ConfirmText,
        [Endpoint]$OnClick,
        [object]$Items
    )
    if ($Items -and ($OnClick -or $Href -or $ConfirmText)) { throw "New-UDCommandItem '$Text': -Items shows more entries, so it excludes -OnClick, -Href and -ConfirmText." }
    if ($OnClick -and $Href) { throw "New-UDCommandItem '$Text': give -OnClick or -Href." }
    $item = @{ part = 'commandItem' }
    foreach ($parameter in 'Text', 'Name', 'Description', 'Href', 'Section', 'Keywords', 'Icon', 'Shortcut', 'Role', 'ConfirmText') {
        if ($PSBoundParameters.ContainsKey($parameter)) { $item[(ConvertTo-PSUComponentPropName $parameter)] = $PSBoundParameters[$parameter] }
    }
    if ($null -ne $Details) { $item.details = ConvertTo-UDCommandDetail -InputObject $Details }
    if ($OnClick) {
        $item.onClick = $OnClick
        $item.variables = Get-UDCommandVariable -Script ([string]$OnClick.GetScriptBlock()) -Cmdlet $PSCmdlet
    }
    if ($Items) { $item.items = Get-UDCommandItem -InputObject $Items -Cmdlet $PSCmdlet }
    $item
}
