function New-UDGantt {
    <#
    .SYNOPSIS
        A Gantt chart and roadmap for PowerShell Universal apps, with a detail panel, search, type filter,
        export and editing that reports to PowerShell.
    .DESCRIPTION
        Built on SVAR React Gantt (MIT). Tasks come from ConvertTo-UDGanttData; rows of any other shape are
        converted with its default columns (Id, Title, Start, End, Parent, Progress, Type, Kind, DependsOn,
        HasChildren). The plan shows a table beside the chart; the roadmap shows the top
        level, or more with -RoadmapDepth, and changes nothing.
        A click shows the task's details in a panel inside the chart.

        The chart is read only until a handler is given: -OnChange switches on moving, resizing, the
        progress, the order and the edit form, -OnCreate adding and copying, -OnDelete deleting and
        -OnLinkChange drawing dependencies. A handler only reports: saving stays with the script, which can
        send the stored state back with Set-UDGanttData. When the script fails (throw), the change is taken
        back, a line under the chart says so, and PSU shows the error's text to the reader. $EventData comes from the browser: check in the script what
        the user may change.

        Light and dark follow the app; colours, sizes and fonts are theme tokens (--psu-gantt-*, then
        --psu-chart-*), and each type takes the colour of its position in -Types, or its own from -ColorMap.

        Get-UDElement returns view (plan or roadmap), scale (year, quarter, month, week, day or hour),
        selected (the selected task as in $EventData, or $null), search (the search text), hiddenTypes (the
        types switched off), enlarged and panelCollapsed.
    .PARAMETER Id
        Component id. Default: a new GUID.
    .PARAMETER Tasks
        The tasks: the output of ConvertTo-UDGanttData, or rows with its default columns.
    .PARAMETER LoadTasks
        Loads the tasks when the chart opens and on Set-UDGanttData -Reload, in place of -Tasks. Return the
        output of ConvertTo-UDGanttData: other rows can reach the browser with every property.
    .PARAMETER LoadChildren
        Loads the tasks below a task with HasChildren when a reader opens it. $EventData: the task. Return
        the output of ConvertTo-UDGanttData. A phase cannot be moved until its tasks are loaded, and the
        dependencies on them show once they are.
    .PARAMETER Links
        Dependencies other than those of DependsOn: rows with Source and Target (task ids), and optionally
        Type (FinishToStart, StartToStart, FinishToFinish, StartToFinish) and Id.
    .PARAMETER Types
        The task types in their order, with labels: [ordered]@{ work = 'Work'; test = 'Test' } or names.
        Type n takes colour slot n (1-12). Default: the types of the tasks, in order.
    .PARAMETER ColorMap
        A fixed colour per type, e.g. @{ Test = '#d97d00'; Build = '#1771be', '#71b7ff' } (one colour, or light
        and dark). Use the same map in every plan, calendar and chart of an app, and a type looks the same in all
        of them. Other types keep the colour of their position. A colour here wins over the theme tokens.
    .PARAMETER Columns
        The columns of the table: title, start, end, days, progress, type and those of
        ConvertTo-UDGanttData -Fields. Names, or [ordered]@{ title = 'Step'; cost = @{ label = 'Cost';
        width = 110; align = 'end'; format = 'currency:EUR' } }. Default: title, start, end.
    .PARAMETER ColumnMenu
        A right-click on the table's head shows and hides columns.
    .PARAMETER Views
        The views of the switch: Plan, Roadmap. Default: both.
    .PARAMETER View
        The view to start with. Default: the first of -Views.
    .PARAMETER RoadmapDepth
        How many levels of tasks the roadmap shows. Default: 1.
    .PARAMETER Scale
        The time scale the plan starts with: Year, Quarter, Month, Week, Day, or Hour for tasks with times
        of day. Default: the finest that shows the whole plan.
    .PARAMETER NoZoom
        Keeps the scale: no zoom buttons, and Ctrl with the mouse wheel does nothing.
    .PARAMETER Start
        The first date of the chart. Default: just before the first task.
    .PARAMETER End
        The last date of the chart. Default: just after the last task.
    .PARAMETER Date
        The date to scroll to first. Default: today.
    .PARAMETER Markers
        Marked dates, each a line with its text: [ordered]@{ '2026-12-18' = 'Change freeze' }, or rows with
        Date and Text.
    .PARAMETER NoToday
        No line for today.
    .PARAMETER HighlightWeekend
        Shades Saturdays and Sundays in the scales Day and Hour.
    .PARAMETER Holidays
        Dates shaded like a weekend: dates, or @{ '2026-12-25' = 'Christmas Day' }. The names stand under the
        chart in the scales Day and Hour.
    .PARAMETER Collapsed
        Starts with every branch closed.
    .PARAMETER Search
        A search field over title, type, the further columns and the details.
    .PARAMETER TypeFilter
        One toggle per type above the chart.
    .PARAMETER Export
        Export buttons: Xlsx, Csv, Json. They export the tasks the reader sees (search and type filter),
        built in the browser. The JSON follows a published JSON Schema.
    .PARAMETER ExportFileName
        The file name of an export, without extension, and the title in the JSON. Default: the file is plan, the
        title the chart's name (chart in -Labels).
    .PARAMETER Actions
        Buttons in the panel for every task: [ordered]@{ open = 'Open ticket' } or names. A label can carry
        an icon: [ordered]@{ open = @{ text = 'Open ticket'; icon = 'open' } }. A click calls -OnAction.
    .PARAMETER DetailContent
        Returns PSU components (New-UDTable, New-UDButton, ...) shown in the panel under the details of the
        selected task; runs on each selection. $EventData: the task.
    .PARAMETER NoPanel
        No detail panel; for a chart that only reports clicks with -OnTaskClick.
        With the panel, a reader can collapse it; it stays collapsed until its own button opens it.
    .PARAMETER PanelCollapsed
        The panel starts collapsed to its narrow strip. A click on a task then shows no details until the reader
        opens the panel with the button in the strip. Without this switch the panel starts open.
    .PARAMETER NoToolbar
        No buttons over the chart for a new task, branches, table, zoom and today. The switch of the views
        stays, and so do the menu on a right-click and the keys.
    .PARAMETER NoTooltip
        No tooltip on the bars.
    .PARAMETER NoContextMenu
        No menu on a right-click.
    .PARAMETER NoEditor
        No form: dragging still changes tasks, and the button for a new task sends one with the title
        of -Labels newTask at once.
    .PARAMETER NoDeleteQuestion
        Deletes tasks and dependencies without asking first.
    .PARAMETER Locale
        Language of the controls (English and German) and formats of dates, e.g. de-DE. Default: the browser's.
    .PARAMETER Labels
        Words of the chart's own controls: @{ add = 'New step' }. An unknown name stops the command with a list
        of all names.
    .PARAMETER Height
        Height of the chart with its row of buttons, e.g. 680px or 70vh. Default: theme token --psu-gantt-height.
    .PARAMETER ClassName
        CSS class of the outer element.
    .PARAMETER Style
        CSS styles of the outer element.
    .PARAMETER OnTaskClick
        Runs on a click on a task. $EventData: id, title, start, end, progress, kind, type, parent.
    .PARAMETER OnChange
        Switches on editing; runs after each change. $EventData: the task with its new values, change (move,
        resize, progress, order or edit), index (its place below its parent, whatever sorts the table), old (the values before) and
        changes: every task that changed with it, such as those below a moved summary.
        The reader can make the next change when the script has ended. Alt+Shift with an arrow key moves the
        selected task.
    .PARAMETER OnCreate
        Switches on adding and copying. $EventData: title, start, end, kind, type, parent, target and place (after,
        before or child of which task), copyOf (the id of a copied task) and notLoaded (the ids of the phases
        in the copy whose tasks -LoadChildren has not loaded). The chart shows nothing new
        until the script sends the tasks back (Set-UDGanttData); it then selects the new task.
    .PARAMETER OnDelete
        Switches on deleting; runs after the reader confirmed. $EventData: the task, children (the ids
        below it, which go with it), notLoaded (the ids of the phases, itself included, whose tasks
        -LoadChildren has not loaded: they go too, and children does not name them) and changes: every task
        that changed with it, such as a shorter summary.
    .PARAMETER OnLinkChange
        Switches on drawing, changing and deleting dependencies. $EventData: change (add, update or delete),
        id, source, target, type.
    .PARAMETER OnAction
        Runs on an -Actions button or a link with an action in the details. $EventData: action (the name),
        task (the selected task).
    .EXAMPLE
        New-UDGantt -Tasks (Get-Step | ConvertTo-UDGanttData -Fields Owner) -Columns title, start, end, owner -Search -TypeFilter -Export Xlsx, Json
    .EXAMPLE
        New-UDGantt -Id 'plan' -Tasks (Get-Step | ConvertTo-UDGanttData) -OnChange {
            $ErrorActionPreference = 'Stop'    # only a script that throws counts as failed
            # your own check, before the first write: $EventData comes from the browser
            foreach ($id in @($EventData.changes.id) + @($EventData.changes.parent)) { if ($null -ne $id -and -not (Test-PlanAccess -Task $id)) { throw 'No access' } }
            $EventData.changes | ForEach-Object { Set-Step -Id $_.id -Title $_.title -Start $_.start -End $_.end -Progress $_.progress -Parent $_.parent -Type $_.type -Kind $_.kind }
        }
    .OUTPUTS
        System.Collections.Hashtable - the component for PSU to render.
    #>
    # returns the component's description for PSU; changes no state, so no ShouldProcess
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding(DefaultParameterSetName = 'Tasks')]
    [OutputType([hashtable])]
    param(
        [string]$Id = [guid]::NewGuid().ToString(),
        [Parameter(ParameterSetName = 'Tasks')][AllowNull()][object]$Tasks,
        [Parameter(Mandatory, ParameterSetName = 'Load')][Endpoint]$LoadTasks,
        [Endpoint]$LoadChildren,
        [AllowNull()][object]$Links,
        [AllowNull()][object]$Types,
        [System.Collections.IDictionary]$ColorMap,
        [AllowNull()][object]$Columns,
        [switch]$ColumnMenu,
        [ValidateNotNullOrEmpty()][ValidateSet('Plan', 'Roadmap')][string[]]$Views = @('Plan', 'Roadmap'),
        [ValidateSet('Plan', 'Roadmap')][string]$View,
        [ValidateRange(1, 20)][int]$RoadmapDepth,
        [ValidateSet('Year', 'Quarter', 'Month', 'Week', 'Day', 'Hour')][string]$Scale,
        [switch]$NoZoom,
        [datetime]$Start,
        [datetime]$End,
        [datetime]$Date,
        [AllowNull()][object]$Markers,
        [switch]$NoToday,
        [switch]$HighlightWeekend,
        [AllowNull()][object]$Holidays,
        [switch]$Collapsed,
        [switch]$Search,
        [switch]$TypeFilter,
        [ValidateSet('Xlsx', 'Csv', 'Json')][string[]]$Export,
        [string]$ExportFileName,
        [AllowNull()][object]$Actions,
        [Endpoint]$DetailContent,
        [switch]$NoPanel,
        [switch]$PanelCollapsed,
        [switch]$NoToolbar,
        [switch]$NoTooltip,
        [switch]$NoContextMenu,
        [switch]$NoEditor,
        [switch]$NoDeleteQuestion,
        [string]$Locale,
        [hashtable]$Labels,
        [string]$Height,
        [string]$ClassName,
        [hashtable]$Style,
        [Endpoint]$OnTaskClick,
        [Endpoint]$OnChange,
        [Endpoint]$OnCreate,
        [Endpoint]$OnDelete,
        [Endpoint]$OnLinkChange,
        [Endpoint]$OnAction
    )
    Assert-UDGanttParameter -Bound $PSBoundParameters
    $tableColumns = ConvertTo-UDGanttColumn -InputObject $Columns
    $component = @{
        type             = 'ud-gantt'
        id               = $Id
        assetId          = $Script:AssetId
        isPlugin         = $true
        tasks            = ConvertTo-UDGanttTaskList -InputObject $Tasks -Column $tableColumns.name
        links            = ConvertTo-UDGanttLink -InputObject $Links
        types            = ConvertTo-PSUComponentNameList -InputObject $Types -LabelKey 'label'
        actions          = ConvertTo-PSUComponentNameList -InputObject $Actions -LabelKey 'text'
        columns          = $tableColumns
        markers          = ConvertTo-UDGanttMarker -InputObject $Markers -Name 'Markers'
        holidays         = ConvertTo-UDGanttMarker -InputObject $Holidays -Name 'Holidays'
        views            = @($Views.ToLowerInvariant() | Select-Object -Unique)
        view             = ($View ? $View : $Views[0]).ToLowerInvariant()
        export           = @($(foreach ($format in $Export) { $format.ToLowerInvariant() }) | Select-Object -Unique)
        columnMenu       = $ColumnMenu.IsPresent
        highlightWeekend = $HighlightWeekend.IsPresent
        collapsed        = $Collapsed.IsPresent
        search           = $Search.IsPresent
        typeFilter       = $TypeFilter.IsPresent
        zoom             = -not $NoZoom
        today            = -not $NoToday
        panel            = -not $NoPanel
        panelCollapsed   = $PanelCollapsed.IsPresent
        toolbar          = -not $NoToolbar
        tooltip          = -not $NoTooltip
        contextMenu      = -not $NoContextMenu
        editor           = -not $NoEditor
        confirmDelete    = -not $NoDeleteQuestion
    }
    if ($ColorMap) { $component.colorMap = ConvertTo-UDGanttColorMap -ColorMap $ColorMap -Types $component.types -Tasks $component.tasks -Later:($LoadTasks -or $LoadChildren) }
    # with -LoadTasks, -LoadChildren or an empty chart the task may come later
    if ($component.tasks.Count -and -not $LoadChildren) {
        Write-UDGanttUnknownTask -Tasks $component.tasks -Links $component.links
        Write-UDGanttUnknownColumn -Tasks $component.tasks -Column $component.columns.name
    }
    foreach ($name in 'Start', 'End', 'Date') {
        if ($PSBoundParameters.ContainsKey($name)) { $component[(ConvertTo-PSUComponentPropName $name)] = ConvertTo-UDGanttDate $PSBoundParameters[$name] }
    }
    foreach ($name in 'RoadmapDepth', 'Scale', 'ExportFileName', 'Locale', 'Labels', 'Height', 'ClassName', 'Style') {
        if ($PSBoundParameters.ContainsKey($name)) { $component[(ConvertTo-PSUComponentPropName $name)] = $PSBoundParameters[$name] }
    }
    $endpoints = Register-PSUComponentEvent -Bound $PSBoundParameters -Id $Id -Cmdlet $PSCmdlet -Name 'LoadTasks', 'LoadChildren', 'DetailContent', 'OnTaskClick', 'OnChange', 'OnCreate', 'OnDelete', 'OnLinkChange', 'OnAction'
    foreach ($key in $endpoints.Keys) { $component[$key] = $endpoints[$key] }
    $component
}
