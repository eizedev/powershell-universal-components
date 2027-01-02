# The page "Overview" of the showcase app: what to try.

New-UDPage -Name 'Overview' -Url '/overview' -DefaultHomePage -Icon (New-UDIcon -Icon House) -Content {
    . $tours
    New-UDElement -Tag div -Attributes $column.Clone() -Content {
        New-UDTypography -Variant h5 -Text 'Overview'
        New-UDElement -Tag p -Attributes $intro.Clone() -Content { 'How does someone get around in a large app? Press Ctrl+K, or Cmd+K on a Mac, and type what you need. In the empty field, ? opens the help. While the palette is closed, G and then S opens the servers.' }
        New-UDElement -Tag div -Attributes $row.Clone() -Content {
            New-UDButton -Id 'openPalette' -Text 'Open the palette' -OnClick { Show-UDCommandPalette -Id 'palette' }
            New-UDButton -Id 'readPalette' -Text 'Read its state' -Variant outlined -OnClick {
                Show-UDToast -Message (Get-UDElement -Id 'palette' | ConvertTo-Json -Compress)
            }
        }
        New-UDTable -Title 'Try this' -Data @(
            [pscustomobject]@{ Type = 'web'; Result = 'Servers, customers and tickets at once, and after five seconds the archive, which is slow on purpose' }
            [pscustomobject]@{ Type = 'srv:web'; Result = 'Only the servers' }
            [pscustomobject]@{ Type = '?'; Result = 'The help: what you can search, and every key' }
            [pscustomobject]@{ Type = 'cust:'; Result = 'What you can search here, with examples to click' }
            [pscustomobject]@{ Type = '192.0.2.12'; Result = 'The server with this address; 00:00:5E:00:53:12 finds it too' }
            [pscustomobject]@{ Type = 'srv-app'; Result = 'The first five of 40, and a page with all of them' }
            [pscustomobject]@{ Type = 'meyer'; Result = 'A person, with a mail address to copy and a password to reset' }
            [pscustomobject]@{ Type = 'machines'; Result = 'The page Servers, by another word for it' }
            [pscustomobject]@{ Type = 'dark'; Result = 'The dark design' }
            [pscustomobject]@{ Type = 'shortcuts'; Result = 'The keys that open a page while the palette is closed' }
            [pscustomobject]@{ Type = 'old:meyer'; Result = 'What the reader sees when a system does not answer' }
            [pscustomobject]@{ Type = 'tour'; Result = 'A tour that explains the portal' }
        ) -Columns @(
            New-UDTableColumn -Property Type -Title 'Type'
            New-UDTableColumn -Property Result -Title 'What comes up'
        )
    }
}
