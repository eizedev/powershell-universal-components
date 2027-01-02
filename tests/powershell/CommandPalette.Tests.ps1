#Requires -Version 7.4
# Pester tests for PowerShellUniversal.Component.CommandPalette outside PSU, with the Endpoint stub of build/.

BeforeAll {
    . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
    $folder = Join-Path $PSScriptRoot '..' '..' 'modules' 'PowerShellUniversal.Component.CommandPalette'
    $script:module = Import-Module (Join-Path $folder 'PowerShellUniversal.Component.CommandPalette.psm1') -Force -PassThru
    & $script:module { $Script:AssetId = 'asset' }
}
AfterAll { Remove-Module $script:module -Force }

Describe 'New-UDCommandPalette' {
    It 'registers the script of every entry as a prop of its own, also inside a group' {
        $palette = New-UDCommandPalette -Id 'palette' -Items {
            New-UDCommandItem -Text 'Hello' -OnClick { 'hello' }
            New-UDCommandItem -Text 'Design' -Items { New-UDCommandItem -Text 'Light'; New-UDCommandItem -Text 'Dark' -OnClick { 'dark' } }
        }
        $palette.items[0].onClick | Should -Be 'item0OnClick'
        $palette.item0OnClick | Should -BeOfType ([Endpoint])
        $palette.items[1].items[1].onClick | Should -Be 'item1x1OnClick'
        $palette.item1x1OnClick | Should -BeOfType ([Endpoint])
    }
    It 'keeps one entry a list, and works without any' {
        , (New-UDCommandPalette -Id 'palette' -Items (New-UDCommandItem -Text 'One')).items | Should -BeOfType ([object[]])
        (New-UDCommandPalette -Id 'palette').items.Count | Should -Be 0
    }
    It 'leaves an entry as it was, so an app can use it twice' {
        $item = New-UDCommandItem -Text 'Hello' -OnClick { 'hello' }
        $null = New-UDCommandPalette -Id 'one' -Items $item
        $item.onClick | Should -BeOfType ([Endpoint])
        (New-UDCommandPalette -Id 'two' -Items $item).items[0].onClick | Should -Be 'item0OnClick'
    }
    It 'passes on only what the app set' {
        $palette = New-UDCommandPalette -Id 'palette' -MaxRecent 3
        $palette.maxRecent | Should -Be 3
        $palette.ContainsKey('searchDelay') | Should -BeFalse
    }
    It 'passes on how the palette behaves: <Name>' -ForEach @(
        @{ Name = 'emptySources'; Setting = @{ EmptySources = 'Headings' }; Value = 'Headings' }
        @{ Name = 'searchingSources'; Setting = @{ SearchingSources = 'Hidden' }; Value = 'Hidden' }
        @{ Name = 'shortcutDelay'; Setting = @{ ShortcutDelay = 1000 }; Value = 1000 }
        @{ Name = 'helpGroupSize'; Setting = @{ HelpGroupSize = 3 }; Value = 3 }
        @{ Name = 'noHelp'; Setting = @{ NoHelp = $true }; Value = $true }
        @{ Name = 'closeOnNewTab'; Setting = @{ CloseOnNewTab = $true }; Value = $true }
    ) {
        (New-UDCommandPalette -Id 'palette' @Setting).$Name | Should -Be $Value
        [bool](New-UDCommandPalette -Id 'palette').$Name | Should -BeFalse
    }
    It 'says in the search script whether the threads stay as they are' {
        $source = New-UDCommandSource -Name 'Servers' -OnSearch { }
        (New-UDCommandPalette -Id 'palette' -Sources $source).source0OnSearch.GetScriptBlock() | Should -Match '-NoThreadIncrease:\$false'
        (New-UDCommandPalette -Id 'palette' -Sources $source -NoThreadIncrease).source0OnSearch.GetScriptBlock() | Should -Match '-NoThreadIncrease:\$true'
    }
    It 'takes what can be found in a source, and one example stays a list' {
        $source = (New-UDCommandPalette -Id 'palette' -Sources (New-UDCommandSource -Name 'Servers' -Description 'By name' -Examples 'web' -OnSearch { })).sources[0]
        $source.description | Should -Be 'By name'
        , $source.examples | Should -BeOfType ([array])
    }
    It 'refuses the prefix <_>, and says why' -ForEach '?', '?a', 'a b', 'a:', "srv`n" {
        { New-UDCommandSource -Name 'Servers' -Prefix $_ -OnSearch { } } | Should -Throw '*opens the help*'
    }
    It 'refuses two sources with one name or one prefix' {
        $one = New-UDCommandSource -Name 'Servers' -Prefix 'srv' -OnSearch { }
        { New-UDCommandPalette -Id 'palette' -Sources $one, $one } | Should -Throw '*name "Servers"*'
        { New-UDCommandPalette -Id 'palette' -Sources $one, (New-UDCommandSource -Name 'Other' -Prefix 'SRV' -OnSearch { }) } | Should -Throw '*prefix "SRV"*'
    }
    It 'refuses options of kbar that would switch off a part of the palette' {
        { New-UDCommandPalette -Id 'palette' -Options @{ toggleShortcut = 'x' } } | Should -Throw
        (New-UDCommandPalette -Id 'palette' -Options @{ disableDocumentLock = $true }).options.disableDocumentLock | Should -BeTrue
    }
    It 'gives each source made in a loop the values of its own round' {
        $sources = foreach ($number in 1, 2) { New-UDCommandSource -Name "S$number" -OnSearch { $number } }
        $sources[0].variables.number | Should -Be 1
        $sources[1].variables.number | Should -Be 2
    }
}

Describe 'Entries' {
    It 'leaves out an entry with a wrong key, with all below it, and keeps the others' {
        $palette = New-UDCommandPalette -Id 'palette' -WarningVariable warnings -WarningAction SilentlyContinue -Items @(
            @{ Text = 'Secret'; Rolle = 'Operator'; Items = @(@{ Text = 'Below' }) }
            @{ Text = 'Open' }
        )
        $palette.items.text | Should -Be 'Open'
        $palette | ConvertTo-Json -Depth 9 | Should -Not -Match 'Secret|Below'
        "$warnings" | Should -Match 'Secret.*Rolle'
    }
    It 'takes a script from a .psd1 file, which PowerShell wraps twice' {
        $file = Join-Path $TestDrive 'links.psd1'
        "@{ Items = @(@{ Text = 'Hello'; OnClick = { 'from the file' } }) }" | Set-Content -LiteralPath $file
        $palette = New-UDCommandPalette -Id 'palette' -Items (Import-PowerShellDataFile -LiteralPath $file).Items
        & ([scriptblock]::Create($palette.item0OnClick.GetScriptBlock())) | Should -Be 'from the file'
    }
    It 'keeps the order of details, and their values as text' {
        $details = (New-UDCommandItem -Text 'web01' -Details ([ordered]@{ State = 'Running'; Ports = 80, 443; Owner = $null })).details
        $details.name | Should -Be 'State', 'Ports', 'Owner'
        $details.value | Should -Be 'Running', '80, 443', ''
        (New-UDCommandItem -Text 'web01' -Details @{ A = 1 }).details.Count | Should -Be 1
    }
    It 'refuses a group that also does something, and a script beside an address' {
        { New-UDCommandItem -Text 'Design' -Href '/design' -Items { New-UDCommandItem -Text 'Dark' } } | Should -Throw '*excludes*'
        { New-UDCommandItem -Text 'Help' -Href '/help' -OnClick { } } | Should -Throw '*one of -OnClick, -Href and*'
    }
    It 'takes a text to copy, and nothing else beside it' {
        $item = (New-UDCommandPalette -Id 'palette' -Items @{ Text = 'Copy'; CopyText = '192.0.2.12'; InHelp = $true }).items[0]
        $item.copyText | Should -Be '192.0.2.12'
        $item.inHelp | Should -BeTrue
        { New-UDCommandItem -Text 'Copy' -CopyText 'a' -Href '/a' } | Should -Throw '*-CopyText*'
        { New-UDCommandItem -Text 'Copy' -CopyText 'a' -OnClick { } } | Should -Throw '*-CopyText*'
        { New-UDCommandItem -Text 'Copy' -CopyText 'a' -Items { New-UDCommandItem -Text 'b' } } | Should -Throw '*excludes*'
    }
    It 'takes pages without a variable in their address, and adds an entry with the same address to its page' {
        $palette = New-UDCommandPalette -Id 'palette' -Pages @(@{ Name = 'Servers'; Url = '/servers' }, @{ Name = 'One'; Url = '/servers/:id' }) -Items (New-UDCommandItem -Text 'Servers' -Href '/servers' -Keywords 'hosts')
        $palette.items.Count | Should -Be 1
        $palette.items[0].keywords | Should -Be 'hosts'
        $palette.items[0].section | Should -Be 'Pages'
    }
    It 'keeps a web address of a page' {
        (New-UDCommandPalette -Id 'palette' -Pages @(@{ Name = 'Wiki'; Url = 'https://wiki.example.com' })).items[0].href | Should -Be 'https://wiki.example.com'
    }
    It 'takes the role of a page with a web address too, and takes a star in one' {
        $Roles = @('Reader')
        $Roles.Count | Should -Be 1
        $pages = @(@{ Name = 'Vault'; Url = 'https://x.example.com/vault'; Role = 'Operator' }, @{ Name = 'All'; Url = 'https://x.example.com/?q=*' }, @{ Name = 'Star'; Url = '/star/*' }, @{ Name = 'Nobody'; Url = '/nobody'; Role = '', '' })
        (New-UDCommandPalette -Id 'palette' -Pages $pages).items.text | Should -Be 'All', 'Nobody'
    }
    It 'keeps every entry with the address of a page' {
        $pages = @(@{ Name = 'Orders'; Url = '/orders' })
        $palette = New-UDCommandPalette -Id 'palette' -Pages $pages -Items @(New-UDCommandItem -Text 'Open orders' -Href '/orders'; New-UDCommandItem -Text 'New order' -Href '/orders')
        $palette.items.text | Should -Be 'Open orders', 'New order'
    }
    It 'takes what New-UDPage returns, which has Roles beside Role' {
        $pages = @([pscustomobject]@{ Name = 'Home'; Url = 'home'; Role = $null; Roles = @() }, [pscustomobject]@{ Name = 'Vault'; Url = 'vault'; Role = @('Operator'); Roles = @('Operator') })
        $Roles = @('Operator')
        $Roles.Count | Should -Be 1
        (New-UDCommandPalette -Id 'palette' -Pages $pages).items.text | Should -Be 'Home', 'Vault'
    }
    It 'leaves out a page whose role is misspelled, and what adds to it' -ForEach @(
        @{ Page = @{ Name = 'Vault'; Url = '/vault'; Roles = 'Operator' } }
        @{ Page = '{ "Name": "Vault", "Url": "/vault", "Roles": ["Operator"] }' | ConvertFrom-Json }
        @{ Page = '{ "Name": "Vault", "Url": "/vault", "roles": ["Operator"] }' | ConvertFrom-Json -AsHashtable }
        @{ Page = @{ Name = 'Vault'; Url = '/vault'; ' Role ' = 'Operator' } }
        @{ Page = @{ Name = 'Vault'; Url = '/vault'; Rolls = 'Operator' } }
        @{ Page = @{ Name = 'Vault'; Url = '/vault'; RoleName = 'Operator'; Keys = 'g v' } }
        @{ Page = '{ "Name": "Vault", "Url": "/vault", "role": "Reader", "Role": "Operator" }' | ConvertFrom-Json -AsHashtable }
    ) {
        $Roles = @('Operator')
        $Roles.Count | Should -Be 1
        $palette = New-UDCommandPalette -Id 'palette' -Pages @($Page, @{ Name = 'Home'; Url = '/home' }) -Items (New-UDCommandItem -Text 'Keys' -Href '/vault') -WarningVariable warnings -WarningAction SilentlyContinue
        $palette.items.text | Should -Be 'Home'
        "$warnings" | Should -Match 'Vault.*in place of Role'
    }
}

Describe 'Roles' {
    BeforeAll {
        $script:items = @(
            New-UDCommandItem -Text 'Open'
            New-UDCommandItem -Text 'Secret' -Keywords 'hidden' -Role 'Operator' -OnClick { }
            New-UDCommandItem -Text 'Group' -Role 'Operator' -Items { New-UDCommandItem -Text 'Child' -OnClick { } }
        )
        $script:pages = @(@{ Name = 'Vault'; Url = '/vault'; Role = 'Operator' })
        $script:sources = New-UDCommandSource -Name 'Vaults' -Role 'Operator' -OnSearch { }
    }
    It 'sends nothing of what the reader may not see' {
        $Roles = @('Reader')
        $sent = New-UDCommandPalette -Id 'palette' -Items ($script:items + (New-UDCommandItem -Text 'Renamed' -Href '/vault')) -Pages $script:pages -Sources $script:sources
        $Roles.Count | Should -Be 1
        $sent.items.text | Should -Be 'Open'
        $sent.sources.Count | Should -Be 0
        @($sent.Keys) -match 'OnClick|OnSearch' | Should -BeNullOrEmpty
    }
    It 'reads the role of a page from JSON, whatever its case' {
        $Roles = @('Reader')
        $Roles.Count | Should -Be 1
        $pages = '[{ "Name": "Vault", "Url": "/vault", "role": ["Operator"] }]' | ConvertFrom-Json -AsHashtable
        (New-UDCommandPalette -Id 'palette' -Pages $pages).items.Count | Should -Be 0
    }
    It 'keeps the role of a page with <Name>' -ForEach @(
        @{ Name = 'an entry named Keys'; Pages = @{ Name = 'Vault'; Url = '/vault'; Role = 'Operator'; Keys = 'g v' } }
        @{ Name = 'role beside Role'; Pages = '{ "Name": "Vault", "Url": " /vault ", "Role": ["Operator"], "role": null }' | ConvertFrom-Json -AsHashtable }
        @{ Name = 'an empty role in its list'; Pages = @{ Name = 'Vault'; Url = '/vault'; Role = 'Operator', '' } }
        @{ Name = 'an empty list beside it'; Pages = '{ "Name": "Vault", "Url": "/vault", "role": ["", ""], "Role": "Operator" }' | ConvertFrom-Json -AsHashtable }
    ) {
        $Roles = @('Reader')
        $Roles.Count | Should -Be 1
        (New-UDCommandPalette -Id 'palette' -Pages $Pages).items.Count | Should -Be 0
        $Roles = @('Operator')
        (New-UDCommandPalette -Id 'palette' -Pages $Pages).items.text | Should -Be 'Vault'
    }
    It 'takes a page with a longer word such as RolloutDate' {
        (New-UDCommandPalette -Id 'palette' -Pages ([pscustomobject]@{ Name = 'Home'; Url = '/home'; RolloutDate = '2027-01-01' })).items.text | Should -Be 'Home'
    }
    It 'keeps the role of a page that an entry adds to, unless the entry sets one' {
        $Roles = @('Reader')
        $Roles.Count | Should -Be 1
        (New-UDCommandPalette -Id 'palette' -Items (New-UDCommandItem -Text 'Safe' -Href '/vault' -Keywords 'keys') -Pages $script:pages).items.Count | Should -Be 0
        (New-UDCommandPalette -Id 'palette' -Items (New-UDCommandItem -Text 'Safe' -Href '/vault' -Role 'Reader') -Pages $script:pages).items.text | Should -Be 'Safe'
    }
    It 'knows the page an entry adds to when its address is written <Entry>' -ForEach @(
        @{ Page = '/vault'; Entry = '/VAULT/' }, @{ Page = '/vault/'; Entry = '/vault' }, @{ Page = 'vault'; Entry = 'vault' }, @{ Page = '/vault'; Entry = ' /vault ' }, @{ Page = 'https://x.example.com/Vault'; Entry = 'https://x.example.com/vault/' }
    ) {
        $Roles = @('Reader')
        $Roles.Count | Should -Be 1
        $restricted = @{ Name = 'Vault'; Url = $Page; Role = 'Operator' }; $open = @{ Name = 'Open'; Url = $Page }
        foreach ($pages in @($restricted), @($restricted, $open), @($open, $restricted)) {
            (New-UDCommandPalette -Id 'palette' -Pages $pages -Items (New-UDCommandItem -Text 'Added' -Href $Entry)).items.text | Should -Not -Contain 'Added'
        }
        # the browser opens no address of the app without its first slash
        (New-UDCommandPalette -Id 'palette' -Pages $open -Items (New-UDCommandItem -Text 'Added' -Href $Entry)).items[0].href | Should -Match '^(/|https://x\.example\.com/)\w'
    }
    It 'opens the address an entry sets, which can differ from the page in its case' {
        $items = 'https://x.example.com/?p=news', 'https://x.example.com/?p=NEWS' | ForEach-Object { New-UDCommandItem -Text $_ -Href $_ }
        $sent = New-UDCommandPalette -Id 'palette' -Pages @(@{ Name = 'News'; Url = 'https://x.example.com/?p=News' }) -Items $items
        $sent.items.href | Should -BeExactly $items.href
    }
    It 'leaves other entries that open a page to their own role, and every other page alone' {
        $pages = @(@{ Name = 'News'; Url = 'https://x.example.com/?p=news' }, @{ Name = 'Vault'; Url = 'https://x.example.com/?p=vault'; Role = 'Operator' })
        $items = @(
            New-UDCommandItem -Text 'News' -Href 'https://x.example.com/?p=news' -Keywords 'today'
            New-UDCommandItem -Text 'Group' -Items { New-UDCommandItem -Text 'Inside' -Href 'https://x.example.com/?p=vault'; New-UDCommandItem -Text 'Hidden' -Href '/vault' -Role 'Operator' }
        )
        $Roles = @('Reader')
        $Roles.Count | Should -Be 1
        $sent = New-UDCommandPalette -Id 'palette' -Items $items -Pages $pages
        $sent.items.text | Should -Be 'News', 'Group'
        $sent.items[1].items.text | Should -Be 'Inside'
    }
    It 'tells the browser which source needs a role, so that it remembers no hit of it' {
        $Roles = @('Operator')
        $Roles.Count | Should -Be 1
        (New-UDCommandPalette -Id 'palette' -Sources $script:sources).sources[0].restricted | Should -BeTrue
    }
    It 'refuses an empty role, which would mean everyone' {
        { New-UDCommandItem -Text 'Open' -Role '' } | Should -Throw
        { New-UDCommandSource -Name 'Servers' -Role $null -OnSearch { } } | Should -Throw
    }
    It 'shows it to a reader with the role, whatever its case' {
        $Roles = @('operator')
        $sent = New-UDCommandPalette -Id 'palette' -Items $script:items -Pages $script:pages -Sources $script:sources
        $Roles.Count | Should -Be 1
        $sent.items.Count | Should -Be 4
        $sent.item2OnClick.RegisteredRoles | Should -Be 'Operator'
        $sent.item3x0OnClick.RegisteredRoles | Should -Be 'Operator'
        $sent.source0OnSearch.RegisteredRoles | Should -Be 'Operator'
    }
}
