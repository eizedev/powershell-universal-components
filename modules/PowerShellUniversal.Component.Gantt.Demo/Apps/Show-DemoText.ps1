<#
    The longer texts of the showcase and the window that shows them: what each initiative of the Roadmap page is
    about, and the issues of the Migration page. In an app of your own they come from where the work is described,
    such as a tracker or a wiki.
#>

function Get-DemoProjectText {
    # by the id of the initiative; the steps below an initiative show its text
    @{
        identity   = [ordered]@{
            About        = 'People sign in once in the morning and reach all their applications. Today they need up to six passwords.'
            Why          = 'Forgotten passwords are the most frequent call at the service desk, and accounts of people who left stay open too long.'
            Included     = 'All applications for employees, on computers and phones.'
            'Not included' = 'Accounts of customers and suppliers.'
            'Next steps' = 'Connect the travel booking and the time recording, then switch off their own passwords.'
            Risks        = 'Two old applications cannot use the new sign-in. They need an update or a replacement.'
            Status       = 'On track. Nine of ten people already use a second factor.'
        }
        platform   = [ordered]@{
            About        = 'New servers and storage replace the old cluster, which is six years old and full.'
            Why          = 'The maintenance contract ends, spare parts are expensive, and new projects find no room.'
            Included     = 'Servers, storage, their network, and the move of all virtual machines.'
            'Not included' = 'New versions of the applications on them.'
            'Next steps' = 'Test what happens when a host fails, then move the file servers.'
            Risks        = 'A late delivery moves everything behind it. The old cluster can stay for three more months.'
            Status       = 'On track. The hardware is ordered. The plan of the migration has the details.'
        }
        switchoff  = [ordered]@{
            About        = 'The last day of the old cluster: it is switched off, wiped and collected.'
            Why          = 'It uses as much power as ten households, and its room is needed.'
            Included     = 'Wiping the disks with a certificate, and the collection by a recycling company.'
            'Not included' = 'The cooling of the room, which stays for the network.'
            'Next steps' = 'Agree on the day with the departments once the last server has moved.'
            Risks        = 'A forgotten server still runs on it. So it is only disconnected for two weeks first.'
            Status       = 'Waits for the new server platform.'
        }
        backup     = [ordered]@{
            About        = 'Every backup gets a copy in a second building, so a fire or a water pipe costs no data.'
            Why          = 'Today servers and backups stand in the same building. The insurance asks for a second place.'
            Included     = 'All servers and databases, with a copy each night.'
            'Not included' = 'A second data centre that takes over at once.'
            'Next steps' = 'Choose one of the two rooms on offer and order the line to it.'
            Risks        = 'The line may be too slow for the first full copy. It can be brought there on disks.'
            Status       = 'Not started. The budget is approved.'
        }
        audit      = [ordered]@{
            About        = 'An auditor checks for three days whether we handle information as safely as our rules say.'
            Why          = 'Two large customers only sign contracts with companies that have the certificate.'
            Included     = 'IT, human resources and the entrance to the buildings.'
            'Not included' = 'The production sites. They follow next year.'
            'Next steps' = 'Close the last points of the rehearsal and tell the departments who will be asked.'
            Risks        = 'Missing records of trainings. Each team lead checks the list of their team.'
            Status       = 'In preparation. The rehearsal found four small points.'
        }
        automation = [ordered]@{
            About        = 'Departments order access, storage or a new phone in a portal and get it within minutes.'
            Why          = 'A simple request takes three days today, most of it waiting for somebody to do it by hand.'
            Included     = 'The ten most frequent requests, with an approval where one is needed.'
            'Not included' = 'Requests that need advice, such as new software.'
            'Next steps' = 'Try the first two requests with the finance department.'
            Risks        = 'Nobody uses the portal if it is harder than a call. So a department tests every form first.'
            Status       = 'Started. The first form is ready to be tested.'
        }
        offices    = [ordered]@{
            About        = 'The branch offices get faster lines and new wireless access points.'
            Why          = 'Video calls break off, and large files take minutes to open.'
            Included     = 'Twelve offices, with lines, switches and wireless.'
            'Not included' = 'The headquarters, whose network is two years old.'
            'Next steps' = 'Visit the first three offices and measure the wireless signal.'
            Risks        = 'Some landlords have to agree to the building work. We ask them early.'
            Status       = 'Not started. The offers of three providers are here.'
        }
        workplace  = [ordered]@{
            About        = 'Everybody with a computer older than four years gets a new one.'
            Why          = 'Old devices are slow, fail more often and soon get no more security updates.'
            Included     = '430 notebooks with docking station, and the move of all files.'
            'Not included' = 'Phones and the computers on the shop floor.'
            'Next steps' = 'Let twenty people from all departments try two models.'
            Risks        = 'Too many swaps at once overload the service desk. So one department follows the other.'
            Status       = 'Not started. The number of devices is known.'
        }
    }
}

function Get-DemoIssueText {
    # by the number of the issue
    @{
        '#214' = [ordered]@{
            About = 'Do our licences cover the new hosts?'
            Text  = 'The new hosts have more cores than the old ones, and some products are licensed per core. Please check the contracts of the database and the backup software, and order what is missing before the cluster goes live.'
        }
        '#219' = [ordered]@{
            About = 'The service desk can answer questions from the first day on.'
            Text  = 'Users will call when a drive or a program does not open. Show the team what changes, which messages to expect and whom to ask. Please plan two sessions, so that somebody can still answer the phone.'
        }
        '#226' = [ordered]@{
            About = 'The backup server can reach the new hosts.'
            Text  = 'The backup server stands in another network and needs access to the new hosts and their storage. Please send the list of hosts to the network team, and test one backup and one restore afterwards.'
        }
    }
}

function Show-DemoText([string]$Title, [Collections.IDictionary]$Text) {
    # a window with one paragraph for each entry. It would lie behind a chart on the full screen, so that ends first
    Invoke-UDJavaScript -JavaScript 'if (document.fullscreenElement) document.exitFullscreen()'
    Show-UDModal -FullWidth -MaxWidth 'sm' -Dividers -Header { New-UDTypography -Variant h6 -Text $Title } -Content {
        foreach ($name in $Text.Keys) {
            New-UDElement -Tag div -Attributes @{ style = @{ marginBottom = '16px' } } -Content {
                New-UDTypography -Variant subtitle2 -Text $name
                New-UDTypography -Variant body2 -Text $Text[$name]
            }
        }
    } -Footer { New-UDButton -Text 'Close' -Variant text -OnClick { Hide-UDModal } }
}
