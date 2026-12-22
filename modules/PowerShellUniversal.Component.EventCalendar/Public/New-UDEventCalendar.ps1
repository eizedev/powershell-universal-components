function New-UDEventCalendar {
    <#
    .SYNOPSIS
        A planning calendar for PowerShell Universal apps: resource timeline, week, month and list, with
        a detail panel, search, type filter, export and editing that reports to PowerShell.
    .DESCRIPTION
        Built on EventCalendar (vkurko/calendar, MIT). Events come from ConvertTo-UDEventCalendarData;
        rows of any other shape are converted with its default columns (Id, Title, Start, End, AllDay,
        Resource, Type, Subtitle). A click shows the event's details in a panel inside the calendar; its
        links and -Actions call PowerShell without leaving the calendar. Moving, resizing, creating by
        selecting and deleting are switched on by their handler and only report: saving stays with the
        script, which can send the stored state back with Set-UDEventCalendarData.

        Light and dark follow the app; colours, sizes and fonts are theme tokens (--psu-calendar-*, then
        --psu-chart-*), and each event type takes the colour of its position in -Types.

        Get-UDElement returns view (EventCalendar's view name), start and end (the visible range, as
        wall-clock text of -TimeZone), selected (the selected event: id, title, start, end, allDay,
        resourceIds, type, or $null), search (the search text), hiddenTypes (the types switched off),
        enlarged (whether the reader enlarged the calendar), panelCollapsed (whether the detail panel
        is collapsed) and panelShare (the panel's share of the width in percent while it stands beside
        the calendar, else $null).
    .PARAMETER Id
        Component id. Default: a new GUID.
    .PARAMETER Events
        The events: the output of ConvertTo-UDEventCalendarData, or rows with its default columns.
    .PARAMETER Resources
        The rows of the resource timeline: objects with Id, Title and Group (rows with the same Group show
        under one group row), a DataTable, or names.
    .PARAMETER View
        The view to start with: ResourceTimelineDay, ResourceTimelineWeek, TimeGridDay, TimeGridWeek,
        DayGridMonth, ListWeek, ListMonth. Default: the first of -Views.
    .PARAMETER Views
        The views of the toolbar's switch, in this order. Default: ResourceTimelineWeek (with -Resources),
        TimeGridWeek, DayGridMonth, ListWeek.
    .PARAMETER Date
        The date to show first. Default: today.
    .PARAMETER Locale
        The formats of dates, times and names of weekdays and months on screen, and of the CSV export, e.g. de-DE. Default: the browser's, also for a tag the
        browser does not accept.
    .PARAMETER DateLocale
        The formats of dates, times and names of weekdays and months on screen, e.g. en-GB. Default: -Locale,
        also for a tag the browser does not accept.
    .PARAMETER NumberLocale
        The number format whose list separator the CSV export uses: a semicolon where the decimal mark is a
        comma, e.g. de-DE, else a comma. Default: -Locale, also for a tag
        the browser does not accept.
    .PARAMETER TimeZone
        The time zone the calendar shows: a zone name the browser knows (Europe/Berlin, CET, GMT), UTC, an
        offset (+02:00) or local (the browser's, default). A name the browser does not know, such as a
        typo, shows local time without an error. Times in $EventData are wall-clock times of this zone;
        it is sent as $EventData.timeZone.
    .PARAMETER FirstDay
        The first day of the week. Default: Monday.
    .PARAMETER SlotDuration
        The time one column of the resource timeline covers, e.g. 01:00. Default: three hours in the week, one
        hour in the day.
    .PARAMETER ScrollTime
        The time the day and week views scroll to first, e.g. 07:00. Without it the timeline views open
        at the current time, or at the first event when the range does not hold it; the week and day
        views an hour before either.
    .PARAMETER Types
        The event types in their order, with labels: [ordered]@{ patch = 'Patch window'; backup = 'Backup' }
        or names. Type n takes colour slot n (1-12). Default: the types of -Events, in order.
    .PARAMETER Search
        A search field above the calendar, over title, subtitle, the type's label and detail texts.
    .PARAMETER TypeFilter
        One toggle per type above the calendar.
    .PARAMETER Export
        Export buttons: Json, Csv, Xlsx, Ics. They export the events the reader sees (search, type filter
        and visible range), built in the browser.
    .PARAMETER ExportFileName
        The file name of an export, without extension. Default: calendar.
    .PARAMETER Actions
        Buttons in the panel for every event: [ordered]@{ open = 'Open in PSU' } or names. A label can carry
        an icon: [ordered]@{ open = @{ text = 'Open in PSU'; icon = 'open' } } (the names are on the panel
        page). A click calls -OnAction.
    .PARAMETER Labels
        Words of the calendar's own controls in another language, any of: today, the view names
        (resourceTimelineWeek, timeGridWeek, dayGridMonth, listWeek, ...), views, search, searchPlaceholder,
        types, export, exportJson, exportCsv, exportXlsx, exportIcs, details, empty, deleted, deleteFailed,
        delete, close, collapse, expand, divider, dividerValue, enlarge, reduce, fullScreen, exitFullScreen, noEvents,
        noMatch, loadFailed, detailFailed, ok, slow, failed, planned, average, runs.
    .PARAMETER NoPanel
        No detail panel; for a calendar that only reports clicks with -OnEventClick.
    .PARAMETER Height
        Height of the calendar, e.g. 680px (default, theme token --psu-calendar-height) or 70vh. A taller
        calendar shows more events per day in the month.
    .PARAMETER ClassName
        CSS class of the outer element.
    .PARAMETER Style
        CSS styles of the outer element.
    .PARAMETER LoadEvents
        Loads the events of the visible range on every navigation, in place of -Events. $EventData: start,
        end, timeZone. Return the output of ConvertTo-UDEventCalendarData. Give -Types with it.
    .PARAMETER OnEventClick
        Runs on a click on an event. $EventData: id, title, start, end, allDay, resourceIds, type, timeZone.
    .PARAMETER OnChange
        Switches on moving and resizing; runs after each. $EventData: kind (move or resize), the event's
        new id, title, start, end, allDay, resourceIds, type, oldStart, oldEnd, timeZone, and after a
        move to another row resourceId and oldResourceId.
    .PARAMETER OnCreate
        Switches on creating by selecting a range; runs after it. $EventData: start, end, allDay,
        resourceId, timeZone. The calendar shows nothing new until the script sends the event back
        (Set-UDEventCalendarData).
    .PARAMETER OnDelete
        Adds Delete to the panel; runs after the event was removed from the view. $EventData: the event.
        When the script fails (throw), the event comes back and a line over the calendar says so.
    .PARAMETER OnAction
        Runs on an action link (New-UDEventCalendarLink -Action) or an -Actions button. $EventData: action
        (the name), event (the selected event), timeZone.
    .PARAMETER DetailContent
        Returns PSU components (New-UDTable, New-UDButton, ...) shown in the panel under the details of
        the selected event; runs on each selection. $EventData: the event.
    .EXAMPLE
        $events = Get-PatchWindow | ConvertTo-UDEventCalendarData -Title Name -Start Begins -End Ends -Resource Ring -Type Kind
        New-UDEventCalendar -Events $events -Resources $rings -Search -TypeFilter -Export Csv, Ics -OnEventClick {
            Show-UDModal -Header { New-UDTypography -Text $EventData.title } -Content { New-UDTable -Data (Get-PatchStatus $EventData.id) }
        }
    .OUTPUTS
        System.Collections.Hashtable - the component for PSU to render.
    #>
    # returns the component's description for PSU; changes no state, so no ShouldProcess
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    [OutputType([hashtable])]
    param(
        [string]$Id = [guid]::NewGuid().ToString(),
        [AllowNull()][object]$Events,
        [AllowNull()][object]$Resources,
        [ValidateSet('ResourceTimelineDay', 'ResourceTimelineWeek', 'TimeGridDay', 'TimeGridWeek', 'DayGridMonth', 'ListWeek', 'ListMonth')][string]$View,
        [ValidateSet('ResourceTimelineDay', 'ResourceTimelineWeek', 'TimeGridDay', 'TimeGridWeek', 'DayGridMonth', 'ListWeek', 'ListMonth')][string[]]$Views,
        [datetime]$Date,
        [string]$Locale,
        [string]$DateLocale,
        [string]$NumberLocale,
        [ValidatePattern('^(local|[+-]\d{2}:\d{2}|[A-Za-z][A-Za-z0-9_+-]*(/[A-Za-z0-9_+-]+)*)$', ErrorMessage = '-TimeZone "{0}" is not a time zone: give local, UTC, an offset such as +02:00 or a zone name such as Europe/Berlin.')][string]$TimeZone,
        [System.DayOfWeek]$FirstDay = 'Monday',
        [timespan]$SlotDuration,
        [timespan]$ScrollTime,
        [AllowNull()][object]$Types,
        [switch]$Search,
        [switch]$TypeFilter,
        [ValidateSet('Json', 'Csv', 'Xlsx', 'Ics')][string[]]$Export,
        [string]$ExportFileName,
        [AllowNull()][object]$Actions,
        [hashtable]$Labels,
        [switch]$NoPanel,
        [string]$Height,
        [string]$ClassName,
        [hashtable]$Style,
        [Endpoint]$LoadEvents,
        [Endpoint]$OnEventClick,
        [Endpoint]$OnChange,
        [Endpoint]$OnCreate,
        [Endpoint]$OnDelete,
        [Endpoint]$OnAction,
        [Endpoint]$DetailContent
    )
    # the colours and the type filter come from -Types and the rows of -Events; rows that -LoadEvents
    # brings later have no say in them
    if ($LoadEvents -and -not $Types) { Write-Warning 'New-UDEventCalendar: -LoadEvents without -Types: the loaded events get one colour and no type filter. Give -Types.' }
    $component = @{
        type       = 'ud-eventcalendar'
        id         = $Id
        assetId    = $Script:AssetId
        isPlugin   = $true
        events     = ConvertTo-UDEventCalendarEventList -InputObject $Events
        resources  = ConvertTo-UDEventCalendarResource -InputObject $Resources
        types      = ConvertTo-UDEventCalendarList -InputObject $Types -LabelKey 'label'
        actions    = ConvertTo-UDEventCalendarList -InputObject $Actions -LabelKey 'text'
        firstDay   = [int]$FirstDay
        search     = $Search.IsPresent
        typeFilter = $TypeFilter.IsPresent
        export     = @(foreach ($format in $Export) { $format.ToLowerInvariant() })
        panel      = -not $NoPanel
    }
    # EventCalendar's view names start in lower case (resourceTimelineWeek)
    if ($View) { $component.view = ConvertTo-UDEventCalendarPropName $View }
    if ($Views) { $component.views = @($Views | ForEach-Object { ConvertTo-UDEventCalendarPropName $_ }) }
    if ($PSBoundParameters.ContainsKey('Date')) { $component.date = $Date.ToString('yyyy-MM-dd', [cultureinfo]::InvariantCulture) }
    if ($PSBoundParameters.ContainsKey('SlotDuration')) { $component.slotDuration = $SlotDuration.TotalMinutes }
    if ($PSBoundParameters.ContainsKey('ScrollTime')) { $component.scrollTime = $ScrollTime.TotalMinutes }
    foreach ($name in 'Locale', 'DateLocale', 'NumberLocale', 'TimeZone', 'ExportFileName', 'Labels', 'Height', 'ClassName', 'Style') {
        if ($PSBoundParameters.ContainsKey($name)) { $component[(ConvertTo-UDEventCalendarPropName $name)] = $PSBoundParameters[$name] }
    }
    $endpoints = Register-UDEventCalendarEvent -Bound $PSBoundParameters -Id $Id -Cmdlet $PSCmdlet
    foreach ($key in $endpoints.Keys) { $component[$key] = $endpoints[$key] }
    $component
}
