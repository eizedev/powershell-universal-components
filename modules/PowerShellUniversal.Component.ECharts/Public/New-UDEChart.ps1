function New-UDEChart {
    <#
    .SYNOPSIS
        An interactive Apache ECharts chart for PowerShell Universal apps.

    .DESCRIPTION
        Pass the data as it comes - a DataTable from SQL, objects from Invoke-RestMethod or any
        PowerShell command - name the columns, and the chart is built in the browser. Column names are
        matched without regard to case.

        Zoom (mouse wheel, box), the toolbox (box zoom, line/bar/stack switch, restore, PNG, CSV and
        Excel export), tooltips, hover highlighting and legend toggles are on by default. Light and
        dark follow the app's theme switch. -Options takes any Apache ECharts option
        (https://echarts.apache.org/en/option.html) and is merged over the generated one, so every
        ECharts feature stays reachable: objects merge key by key, arrays element by element, an object
        given for an array (yAxis = @{...}) applies to every element.

        Chart types and the columns they use:
        - line, area, step, bar, scatter: -X (category, date or number), -Y (one or more numbers) or
          -Y with -GroupBy (long data: one series per group value); -SecondaryY on a second axis
        - pie, donut, funnel: -X (name), -Y (value)
        - heatmap: -X, -Y (both categories), -Value
        - calendar: -X (date), -Y or -Value
        - boxplot: -X (group, optional), -Y (values) - quartiles, whiskers and outliers are computed
        - strip: -X (category, optional), -Y (values), -GroupBy (colour) - every value as a point, placed
          side by side up to 2000 points (where a band is full they still overlap), spread at random
          above
        - histogram: -Y (values), -Bins - with a median line unless -MarkLine says otherwise
        - candlestick: -X (date), -Open, -Close, -Low, -High, -Volume (optional, own panel)
        - gauge: -Y (value) of the first row, -Min, -Max
        - radar: -X (name per series), -Y (the axes)
        - sankey: -Source, -Target, -Value
        - treemap, sunburst: -Path (columns from the root down, or one column with "a/b/c"), -Y (value)
        - waterfall: -X (step), -Y (change), -Totals (steps that show the running total)
        - gantt: -X (row: server, job, person), -Start, -End, -GroupBy (colour, e.g. status), -Value
          (text in the bar) - maintenance windows, job runs, on-call shifts
        - events: -X (lane), -Start (time), -GroupBy (colour), -Size (circle size) - one circle per
          event, e.g. incidents per service; -EventStyle picks one time line per lane or one grid
        - graph: -Source, -Target, optional -Value, -GroupBy (group of the source node), -TargetGroup
          (group of the target node) - dependency and topology maps; drag, zoom, neighbours on hover
        - tree: -Path (levels, e.g. vCenter, Cluster, Host, VM), -Orient, -Depth - collapsible hierarchy
        - chord: -Source, -Target, -Value - overlaps or hand-overs between the same set of things
        - parallel: -Y (dimensions), -X (name), -GroupBy (colour) - compare many items across many
          measures; drag along an axis to filter
        - themeriver: -X (date), -GroupBy (category), -Y (value) - how a mix changes over time
        - matrix: -Y (rows, e.g. customer), -GroupBy (columns, e.g. KPI), -X (time inside a cell),
          -Value, -CellType - a table of sparklines with one scale per column
        - polar: -X (categories around the circle, e.g. hours), -Y or -GroupBy, -Stacked
        - radialbar: -X (one ring per category), -Y, -Max (the longest ring, three quarters of the circle)
        - bump: -X (period, in the order of the data), -GroupBy (item), -Y (value) - the rank of each
          item per period; equal values rank in the order the items first appear
        - pareto: -X (category, e.g. cause), -Y (value; with no value column the rows are counted),
          -GroupBy (stacked bars) - bars largest first and the cumulative share on a right axis from 0 to 100 %,
          with a reference line at -ParetoThreshold; the bars after it are dimmed. Categories with a
          negative value are left out and counted on the chart. -SecondaryY, -Stacked, -Normalize,
          -Facet, -Sparkline, -Trend, -Band, -MarkArea, -MarkPoint, -LogScale, -NegativeColor,
          -Brush, -OnSelect, -Smooth, -Thresholds, -YBreaks, -Breaks, -XFormat and a second -Y column
          do not apply (a warning says so)

    .PARAMETER Id
        Component id for Get-UDElement, Set-UDElement, Sync-UDElement and Set-UDEChartData.
        Get-UDElement -Id returns the last click (.selected), range (.range) and zoom (.zoom), not the chart's data.
    .PARAMETER Data
        Rows: a DataTable or DataView, objects, hashtables, or a script block returning them.
    .PARAMETER Type
        Chart type, see the description.
    .PARAMETER X
        Column for the x axis, the names (pie, funnel, radar) or the dates (calendar, candlestick).
    .PARAMETER Y
        Value column(s). Without -Y, line/bar/area use every numeric column except -X and -GroupBy.
        Pareto uses one column; without -Y and without a numeric column it counts the rows.
    .PARAMETER GroupBy
        Column whose values become separate series (long data, e.g. one row per day and team). For
        pareto: stacked bars per group, ranked by the category's total; the line runs on the totals.
    .PARAMETER Value
        Value column for heatmap, calendar, matrix, sankey, chord and graph (the weight of an edge).
        For pie, donut, funnel, gauge, box plot, histogram, waterfall, treemap, sunburst and tree it is
        used when -Y is not given. For gantt it is the text on each bar.
    .PARAMETER Path
        Hierarchy columns for treemap, sunburst and tree.
    .PARAMETER Source
        Source column for sankey, graph and chord.
    .PARAMETER Target
        Target column for sankey, graph and chord.
    .PARAMETER Open
        Opening price column for candlestick.
    .PARAMETER Close
        Closing price column for candlestick.
    .PARAMETER Low
        Low price column for candlestick.
    .PARAMETER High
        High price column for candlestick.
    .PARAMETER Volume
        Volume column for candlestick (shown in a second panel).
    .PARAMETER Totals
        Waterfall steps (values of -X) that show the running total, e.g. 'Q1', 'Year'.
    .PARAMETER Start
        Start column for gantt; the time of each event for events.
    .PARAMETER End
        End column for gantt.
    .PARAMETER Size
        Bubble size column for scatter and events (area grows with the value).
    .PARAMETER Band
        Two columns, lower and upper bound, drawn as a shaded range behind the series (forecast,
        confidence or normal operating range).
    .PARAMETER BandName
        Name of the band in the legend. Default: "<lower> - <upper>".
    .PARAMETER MarkArea
        Shaded ranges: @{ from = '2026-11-03T02:00'; to = '2026-11-03T04:00'; name = 'Maintenance' }
        on the x axis, or with axis = 'y' a value range (e.g. the SLA corridor); color optional. On a
        category axis a range covers its categories whole, and from = to shades one category. label
        takes ECharts label options for the range's name, e.g. @{ position = 'insideBottom' }.
    .PARAMETER GaugeStyle
        Progress (default, one value), Ring (one ring per row, e.g. availability per service) or Grade
        (arc coloured by -Thresholds, with a needle).
    .PARAMETER Thresholds
        Upper bounds with colours, ascending:
        @{ value = 95; color = '#e53935' }, @{ value = 99; color = '#d97d00' }, @{ value = 100; color = '#157554' }
        For -GaugeStyle Grade the bands of the dial; for line and area each stretch of the line in the
        colour of its band (e.g. red above an SLA), above the last bound in the last colour.
    .PARAMETER TargetGroup
        For graph: column naming the group of the target node (colour and legend).
    .PARAMETER Orient
        For tree: LR (default), RL, TB, BT or Radial.
    .PARAMETER Depth
        For tree: levels open at the start (default 2); click a node to open or close it.
    .PARAMETER RootName
        For tree: name of the common root when the data has several top-level values.
    .PARAMETER EventStyle
        How -Type events draws its lanes. Lanes: one time line per lane with the circles on it. Grid: one
        time axis with the lanes as rows, readable with many lanes. Auto (default): Lanes while each
        lane gets about 50 px of the chart's height (up to 8 lanes at 400 px), Grid above that; the chart
        switches when its height changes. The zoom moves every lane together.
    .PARAMETER Layout
        For graph: Force (default; nodes arrange themselves, drag to move), Circular, or Layered (left
        to right along the links, e.g. firewall > core switch > access switch > ESXi > VM).
    .PARAMETER CellType
        For matrix: Line (default), Area or Bar in each cell.
    .PARAMETER EdgeLabel
        For graph: column written on each link, e.g. the ports of a connection ('Gi1/0/12 > vmnic2').
    .PARAMETER Undirected
        For graph: lines without arrows (cabling, peerings).
    .PARAMETER Rose
        Pie and donut as a rose (Nightingale) chart: the radius shows the value.
    .PARAMETER Title
        Title above the chart.
    .PARAMETER Subtitle
        Second line under the title.
    .PARAMETER Height
        CSS height. Default: 400px.
    .PARAMETER Width
        CSS width. Default: 100%.
    .PARAMETER ClassName
        CSS class of the chart's outer element, as on PSU's own components. A class that sets
        --psu-chart-* properties styles this chart only.
    .PARAMETER Style
        CSS styles of the chart's outer element, e.g. @{ marginTop = '8px'; border = '1px solid #ccc' },
        or --psu-chart-* properties for this chart only, e.g. @{ '--psu-chart-1' = '#7b1fa2' }.
    .PARAMETER Theme
        Auto (follows the app's light/dark switch), Light or Dark.
    .PARAMETER LightTheme
        Corporate design for the light mode: an Apache ECharts theme as a hashtable, or the path of a
        theme JSON file as the ECharts theme builder downloads it ("Download theme", JSON; the builder's
        project file is refused). Merged over the module's own theme: what the theme
        sets wins, the rest stays. For every chart of an app at once:
        $PSDefaultParameterValues['New-UDEChart:LightTheme'] = '/path/on/the/psu/server/corporate-light.json'
    .PARAMETER DarkTheme
        Corporate design for the dark mode, as -LightTheme.
    .PARAMETER Palette
        Series colours, e.g. '#5470c6', '#91cc75'.
    .PARAMETER ColorMap
        A fixed colour per category name, for every chart type: series names (-Y columns, -GroupBy
        values, gantt groups) and data item names (pie and funnel slices, treemap and sunburst nodes,
        sankey and graph nodes). @{ Failed = '#c62828'; Success = '#157554' }; two colours for light and
        dark mode: @{ Failed = '#c62828', '#e53935' }. Names match without regard to case; categories
        not in the map keep the palette. Colours are hex, rgb(), rgba(), hsl(), hsla() or CSS names.
    .PARAMETER Legend
        Bottom, Top, Left, Right or None. Default: Bottom when there is more than one series.
    .PARAMETER LegendType
        Scroll (default): one line or column with paging arrows when the entries do not fit. Plain: all
        entries, wrapped over several lines (pie and donut make room for them).
    .PARAMETER Format
        Value format for axis, tooltip and labels: number, number:2, integer, currency, currency:USD,
        percent (0.25 -> 25 %), percent100 (25 -> 25 %), compact, compactcurrency:EUR, bytes, duration (seconds),
        duration:min, duration:h, date, datetime, time, text. Numbers use the browser's locale or -Locale.
    .PARAMETER LabelFormat
        Format for value labels (-DataLabels, pie, waterfall). Default: the short form of -Format
        (currency:EUR -> compactcurrency:EUR, "9,9 Mio. EUR" in de-DE), so long numbers do not overlap.
    .PARAMETER XFormat
        Format for x axis labels, e.g. date.
    .PARAMETER Locale
        Locale for numbers, dates and the chart's own texts (toolbox, totals, box plot statistics), e.g.
        de-DE. Default: the browser's language.
    .PARAMETER XTitle
        Name of the x axis.
    .PARAMETER YTitle
        Name of the value axis.
    .PARAMETER SecondaryY
        Columns drawn against a second value axis on the right (along the top with -Horizontal). With
        -Facet each cell has it, with one scale for all cells.
    .PARAMETER SecondaryTitle
        Name of the second value axis; for pareto the name of the cumulative share axis.
    .PARAMETER XAxisType
        Auto (dates become a time axis), Category, Time or Value.
    .PARAMETER Min
        Lower bound (gauge, heatmap/calendar colour scale, radar).
    .PARAMETER Max
        Upper bound (gauge, heatmap/calendar colour scale, radar).
    .PARAMETER ColorScale
        Colours of a heatmap's or calendar's values. Blue (default) goes from few to many. BlueOrange and
        BlueRed have a neutral middle, for values with two directions such as temperatures.
    .PARAMETER ColorScaleMidpoint
        The value with the neutral colour, e.g. 0 for deviations from a plan. Without -ColorScale it
        uses BlueRed, or the colours the app's theme or stylesheet sets. Default for BlueOrange and BlueRed: halfway between the lowest and highest value.
    .PARAMETER YMin
        Lower bound of the value axis.
    .PARAMETER YMax
        Upper bound of the value axis.
    .PARAMETER Bins
        Number of histogram bins. Default: from the number of values (Sturges).
    .PARAMETER Aggregate
        Combine rows with the same x (and group): Sum, Avg, Count, Min or Max (line, area, bar, step,
        scatter, pie, donut, funnel, polar, radialbar, pareto; bump ranks by Sum by default). Without it
        the last row wins. Count counts rows; the others ignore empty values and leave a gap when there
        is none.
        On a time axis only rows with exactly the same timestamp combine: round dates first (to the day,
        the hour) to count events per day.
    .PARAMETER EmptyText
        Text shown when -Data has no rows. Default: "No data" in the language of -Locale.
    .PARAMETER Stacked
        Stack the series (line, area, bar). Pareto stacks its -GroupBy series anyway.
    .PARAMETER Horizontal
        Horizontal bars (bar, boxplot, strip, pareto). Pareto: the largest category on top, the
        cumulative share on an axis above the bars.
    .PARAMETER Normalize
        Stack the series to 100 % per category (shares); the tooltip shows share and original value.
    .PARAMETER ParetoThreshold
        For pareto: the cumulative share in whole percent (1 to 99) where the reference line is
        drawn; the bars after the category that reaches it are dimmed. Default: 80.
    .PARAMETER ParetoStyle
        For pareto: the look of this chart's line, reference line and dimming, over -Options and the
        app's --psu-chart-pareto-* properties. Keys: LineColor, LineWidth (px, up to 20), LineDash
        (solid, dashed, dotted or lengths such as '6 3'), SymbolSize (px, up to 40), ThresholdColor,
        ThresholdWidth, ThresholdDash, DimOpacity (0 to 1). Widths and SymbolSize also take rem and em,
        which the browser checks after conversion with the page's root font size. An unknown key or an
        invalid value gives a warning and is left out; -ParetoStyle $null counts as not given.
    .PARAMETER Smooth
        Smooth lines.
    .PARAMETER LogScale
        Logarithmic value axis.
    .PARAMETER DataLabels
        Values on bars, points and slices (pie, donut and funnel show them by default).
    .PARAMETER MarkLine
        Reference lines: 'median', 'average', 'min', 'max' (per series) or
        @{ value = 48; name = 'SLA'; color = '#e53935' } (fixed; add axis = 'x' for a vertical line).
    .PARAMETER MarkPoint
        Pins on single values: 'min', 'max', 'average' (per series) or
        @{ x = 'Thu'; y = 306; label = 'Outage'; series = 'Mail' } (one point; without series on the first).
    .PARAMETER LabelColumn
        Show this column of the row behind each point as its label (every chart type).
    .PARAMETER LabelTemplate
        Label text from the row: '{Name} ({Cpu} vCPU, {RamGB:integer} GB)'. A placeholder is a column,
        optionally with a format of -Format ('{Size:bytes}', '{Share:percent100:1}'); a list column is
        joined with commas; `n starts a new line. Points without a row of their own (a tree's folders,
        aggregated nodes) keep their name.
    .PARAMETER TooltipColumns
        Columns of the row shown in the tooltip, one line each, optionally with a format and a label:
        'Cpu', 'RamGB:integer', 'Used:bytes', 'Memory (GB)=RamGB:integer'.
    .PARAMETER TooltipTemplate
        Tooltip text from the row, placeholders as in -LabelTemplate; `n starts a new line. Values are
        HTML-escaped.
    .PARAMETER TooltipMode
        Which items the tooltip covers. Auto (default): the element under the pointer wins - a bar,
        a bar segment or a line point shows that element only (stacked bars: plus the stack total),
        a position on the axis without an element shows all series there (stacked bars: the total
        only). Item: always one element, nothing between them. Axis: all series at the position.
        None: no tooltip. Item and Axis apply to line, area, step and bar; the other chart types keep
        their own tooltip and ignore them. A hashtable sets a mode per chart type, '*' for the rest,
        for every chart of an app at once:
        $PSDefaultParameterValues['New-UDEChart:TooltipMode'] = @{ line = 'Axis'; '*' = 'Auto' }
        An unknown mode, or a hashtable key that is not a chart type, is an error.
    .PARAMETER Trend
        A dashed line per series (line, area, bar, scatter; not horizontal bars or -Normalize).
        Linear: the least-squares line. MovingAverage: each point the mean of the last -TrendWindow
        points with a value, from the n-th point on (fewer points than the window: no line), in the
        colour of its series and in the axis tooltip; on a time or value axis in the order of x, on
        a category axis in category order with a gap where a category has no value. It averages each
        series' own values and is not stacked with -Stacked. Colour, width and dash: -TrendStyle,
        else -Options, else the --psu-chart-trend-* properties of the app's stylesheet (docs: Themes).
    .PARAMETER Forecast
        With -Trend Linear on a time or value axis: continue the trend for this many steps of the data.
    .PARAMETER TrendTarget
        With -Trend Linear: continue the trend until it reaches this value and mark the date (a
        datastore at 100 %, a licence limit). Only when that lies ahead and within five times the
        data's span.
    .PARAMETER TrendWindow
        With -Trend MovingAverage: the points each average takes (2 to 10000). Default: 5.
    .PARAMETER TrendStyle
        The look of every trend line of this chart, over -Options and the app's --psu-chart-trend-*
        properties. Keys, in any case:
        - Color: a CSS colour ('#e53935', 'rgb(0,0,0)', 'gray'). A colour name is not checked: an
          unknown one draws in the browser's default colour. Default: a moving average in the colour
          of its series, a linear trend in a palette colour.
        - Width: px or a bare number, more than 0 and up to 20. rem and em are checked in the browser
          after conversion with the page's root font size; a width above 20 px is left out there.
          Default: 1.5.
        - Dash: solid, dashed, dotted, or dash and gap lengths in px ('6 3'), not all 0. Default: dashed.
        An unknown key or an invalid value gives a warning and is left out.
    .PARAMETER TrendName
        Legend name of the trend line. Default: '<series> (trend)', with MovingAverage
        '<series> (<n>-point average)', in the language of -Locale.
    .PARAMETER NegativeColor
        Colour for negative bars (bar, waterfall). Default for waterfall: --psu-chart-fall.
    .PARAMETER PositiveColor
        Colour for rising waterfall steps. Default: --psu-chart-rise.
    .PARAMETER TotalColor
        Colour for the total bars of a waterfall (-Totals). Default: the first palette colour.
    .PARAMETER Breaks
        Gaps cut out of a time or value x axis: @{ start = ...; end = ...; gap = '1%' }, start and end
        as dates (time axis) or numbers. New-UDEChartTimeBreak builds them for nights and weekends.
        Not possible on category axes.
    .PARAMETER YBreaks
        Gaps cut out of the value axis, e.g. @{ start = 200; end = 5000 } when one bar dwarfs the rest.
    .PARAMETER Facet
        Small multiples: one small chart per value of this column (e.g. one per weekday), all with the
        same value scale (line, area, step, bar, scatter). Works with -Horizontal and -SecondaryY
        (each cell with the second axis, one scale for all cells); -Thresholds is not drawn in the cells.
    .PARAMETER FacetColumns
        Small multiples per row. Default: up to 4.
    .PARAMETER Sparkline
        A tiny trend without axes, legend and toolbox, for tiles and tables (line, area, bar).
        Use with -Height, e.g. 60px.
    .PARAMETER Zoom
        Auto (default: mouse wheel and drag; plus a slider with a preview of the data on time axes and
        candlestick charts, and with more than 60 categories), Inside (wheel and drag only), Slider, Both or None.
    .PARAMETER ZoomAxis
        X (default: along the data), Y (the value axis, to look into small values next to large ones)
        or Both. With Both the mouse wheel zooms X, Shift + wheel zooms Y.
    .PARAMETER Brush
        Select a range with the mouse (toolbox button); fires -OnSelect.
    .PARAMETER NoToolbar
        Hide the toolbox, the buttons at the top right of the chart. The older name -NoToolbox works too.
    .PARAMETER NoExport
        Hide the CSV and Excel buttons.
    .PARAMETER NoFullscreen
        Hide the toolbox button that shows the chart alone on the whole screen (Esc returns). The
        button is hidden anyway where the browser cannot show an element full screen (iPhone Safari).
    .PARAMETER ExportColumns
        Columns of the CSV/Excel export, in order: names, or hashtables
        @{ field = 'leadTime'; title = 'Lead time (h)'; type = 'number'; format = 'number:1' }
        with type text, number, integer, currency, percent, date, datetime or boolean. Default: all
        columns of -Data. Without a type, the first value of the column decides, and a value that does
        not fit stays text. A date is a date value or a text such as 2026-11-03.
    .PARAMETER EventColumns
        Columns of the data row that events send back to the server ($EventData.row of a click, the rows
        of a parallel selection). Default: the whole row. Keeps messages small with wide rows; it does
        not hide data - everything in -Data is in the browser anyway.
    .PARAMETER ExportFileName
        File name without extension for PNG, CSV and Excel. Default: the title.
    .PARAMETER Group
        Charts with the same group share tooltip, zoom and legend.
    .PARAMETER Decal
        Patterns on top of colours (helps colour-blind readers and black-and-white prints).
    .PARAMETER Renderer
        Canvas (default, fast) or Svg (sharp when printed or scaled).
    .PARAMETER Options
        Any Apache ECharts option, merged over the generated one. What it sets wins at every width,
        also over the rules of -NarrowWidth and -TinyWidth.
    .PARAMETER NarrowWidth
        Chart width in px at or below which the chart adapts to a phone: smaller text and margins,
        fewer toolbox buttons, percentages inside pie slices. Default: 520. 0 turns these rules off
        above -TinyWidth; a tiny chart still gets them. For no rules at all, add -TinyWidth 0.
    .PARAMETER TinyWidth
        Chart width in px at or below which value labels and the toolbox go too, with the narrow
        rules. Default: 360. 0 turns it off.
    .PARAMETER OnClick
        Runs when a bar, point or slice is clicked. $EventData: seriesName, seriesIndex, dataIndex,
        name, value, row (the clicked data row, when the chart has fewer than 20000 points). For pareto
        dataIndex is the rank (0 for the largest bar) and row the category's first row (with -GroupBy:
        of the category and group); the cumulative share line sends no row. For gantt, take the times from
        row: value holds the name of the lane, then start and end as milliseconds since 1970.
    .PARAMETER OnSelect
        Runs when a range is selected with -Brush. $EventData: from, to (ISO dates on a time axis,
        category names on a category axis, numbers otherwise). For parallel, after dragging along an
        axis: filtered, count and rows (the data rows of the lines still shown, at most 1000).
    .PARAMETER OnZoom
        Runs after zooming. $EventData: from, to, start, end (percent).
    .PARAMETER OnLegendChange
        Runs when a series is shown or hidden. $EventData: name, selected (map of all series).

    .EXAMPLE
        New-UDEChart -Data (Get-Process | Sort-Object CPU -Descending | Select-Object -First 10 Name, CPU) -Type bar -X Name -Y CPU

        Ten busiest processes as bars.

    .EXAMPLE
        $tickets = Invoke-Sqlcmd -Query 'SELECT Day, Team, Opened FROM dbo.TicketsPerDay' -OutputAs DataTables
        New-UDEChart -Data $tickets -Type line -X Day -Y Opened -GroupBy Team -Zoom Both -Brush -OnSelect {
            Sync-UDElement -Id 'ticket-table'   # reload a table for $EventData.from .. $EventData.to
        }

        One line per team from a DataTable, range selection drives another element.

    .EXAMPLE
        New-UDEChart -Data $leadTimes -Type histogram -Y Hours -Format 'duration:h' -MarkLine 'median', @{ value = 48; name = 'SLA' }

        Distribution of lead times with median and SLA line.

    .EXAMPLE
        New-UDEChart -Data $rows -Type bar -X Month -Y Revenue -Options @{
            yAxis  = @{ splitLine = @{ show = $false } }
            series = @(@{ itemStyle = @{ borderRadius = 4 } })
        }

        Simple parameters plus any ECharts option.

    .EXAMPLE
        $tickets = Invoke-RestMethod 'https://helpdesk.example.com/api/tickets?closed=30d'
        New-UDEChart -Data $tickets -Type pareto -X Cause -Aggregate Count -GroupBy Team -ParetoThreshold 80

        The few causes behind most closed tickets: one row per ticket, counted per cause, stacked per team.

    .OUTPUTS
        System.Collections.Hashtable
    #>
    # describes a chart for PSU to render; changes no state, so no ShouldProcess
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    [OutputType([hashtable])]
    param(
        [string]$Id = [guid]::NewGuid().ToString(),
        [Parameter(Mandatory)][AllowNull()][object]$Data,
        [ValidateSet('line', 'area', 'bar', 'scatter', 'step', 'pie', 'donut', 'funnel', 'heatmap', 'calendar', 'boxplot', 'strip', 'histogram', 'candlestick', 'gauge', 'radar', 'sankey', 'treemap', 'sunburst', 'waterfall', 'gantt', 'events', 'graph', 'tree', 'chord', 'parallel', 'themeriver', 'matrix', 'polar', 'radialbar', 'bump', 'pareto')]
        [string]$Type = 'line',
        [string]$X,
        [string[]]$Y,
        [string]$GroupBy,
        [string]$Value,
        [string[]]$Path,
        [string]$Source,
        [string]$Target,
        [string]$Open,
        [string]$Close,
        [string]$Low,
        [string]$High,
        [string]$Volume,
        [string[]]$Totals,
        [string]$Start,
        [string]$End,
        [string]$Size,
        [ValidateCount(2, 2)][string[]]$Band,
        [string]$BandName,
        [object[]]$MarkArea,
        [ValidateSet('Progress', 'Ring', 'Grade')][string]$GaugeStyle = 'Progress',
        [object[]]$Thresholds,
        [switch]$Rose,
        [string]$TargetGroup,
        [ValidateSet('LR', 'RL', 'TB', 'BT', 'Radial')][string]$Orient,
        [ValidateRange(1, 20)][int]$Depth,
        [string]$RootName,
        [ValidateSet('Force', 'Circular', 'Layered')][string]$Layout,
        [ValidateSet('Auto', 'Lanes', 'Grid')][string]$EventStyle,
        [string]$EdgeLabel,
        [ValidateSet('Line', 'Area', 'Bar')][string]$CellType,
        [switch]$Undirected,
        [object[]]$MarkPoint,
        [string]$LabelColumn,
        [string]$LabelTemplate,
        [string[]]$TooltipColumns,
        [string]$TooltipTemplate,
        # tab completion for the mode names; the third argument is the word typed so far
        [ArgumentCompleter({ $word = $args[2]; 'Auto', 'Item', 'Axis', 'None' | Where-Object { $_ -like "$word*" } })]
        # checked in the body: a command of another module that copies the attributes cannot call a private function
        [object]$TooltipMode,
        [ValidateSet('Linear', 'MovingAverage')][string]$Trend,
        [ValidateRange(1, 10000)][int]$Forecast,
        [Nullable[double]]$TrendTarget,
        [ValidateRange(2, 10000)][int]$TrendWindow,
        [hashtable]$TrendStyle,
        [string]$TrendName,
        [string]$Title,
        [string]$Subtitle,
        [string]$Height = '400px',
        [string]$Width,
        [string]$ClassName,
        [hashtable]$Style,
        [ValidateSet('Auto', 'Light', 'Dark')][string]$Theme = 'Auto',
        [object]$LightTheme,
        [object]$DarkTheme,
        [string[]]$Palette,
        [System.Collections.IDictionary]$ColorMap,
        [ValidateSet('Bottom', 'Top', 'Left', 'Right', 'None')][string]$Legend,
        [ValidateSet('Scroll', 'Plain')][string]$LegendType,
        [ValidatePattern('^(number|integer|currency|compactcurrency|percent|percent100|compact|bytes|duration|date|datetime|time|text)(:[A-Za-z0-9]+)?$')][string]$Format,
        [ValidatePattern('^(number|integer|currency|compactcurrency|percent|percent100|compact|bytes|duration|date|datetime|time|text)(:[A-Za-z0-9]+)?$')][string]$LabelFormat,
        [ValidatePattern('^(number|integer|currency|percent|percent100|compact|bytes|duration|date|datetime|time|text)(:[A-Za-z0-9]+)?$')][string]$XFormat,
        [ValidatePattern('^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$')][string]$Locale,
        [string]$XTitle,
        [string]$YTitle,
        [string[]]$SecondaryY,
        [string]$SecondaryTitle,
        [ValidateSet('Auto', 'Category', 'Time', 'Value')][string]$XAxisType = 'Auto',
        [Nullable[double]]$Min,
        [Nullable[double]]$Max,
        [ValidateSet('Blue', 'BlueOrange', 'BlueRed')][string]$ColorScale,
        [Nullable[double]]$ColorScaleMidpoint,
        [Nullable[double]]$YMin,
        [Nullable[double]]$YMax,
        [ValidateRange(1, 500)][int]$Bins,
        [ValidateSet('Sum', 'Avg', 'Count', 'Min', 'Max')][string]$Aggregate,
        [string]$EmptyText,
        [switch]$Stacked,
        [switch]$Horizontal,
        [switch]$Normalize,
        [ValidateRange(1, 99)][int]$ParetoThreshold,
        [hashtable]$ParetoStyle,
        [switch]$Smooth,
        [switch]$LogScale,
        [switch]$DataLabels,
        [object[]]$MarkLine,
        [string]$NegativeColor,
        [string]$PositiveColor,
        [string]$TotalColor,
        [object[]]$Breaks,
        [object[]]$YBreaks,
        [string]$Facet,
        [ValidateRange(1, 12)][int]$FacetColumns,
        [switch]$Sparkline,
        [ValidateSet('Auto', 'Inside', 'Slider', 'Both', 'None')][string]$Zoom = 'Auto',
        [ValidateSet('X', 'Y', 'Both')][string]$ZoomAxis = 'X',
        [switch]$Brush,
        [Alias('NoToolbox')][switch]$NoToolbar,
        [switch]$NoExport,
        [switch]$NoFullscreen,
        [object[]]$ExportColumns,
        [string[]]$EventColumns,
        [string]$ExportFileName,
        [string]$Group,
        [switch]$Decal,
        [ValidateSet('Canvas', 'Svg')][string]$Renderer = 'Canvas',
        [hashtable]$Options,
        [ValidateRange(0, 10000)][int]$NarrowWidth,
        [ValidateRange(0, 10000)][int]$TinyWidth,
        [Endpoint]$OnClick,
        [Endpoint]$OnSelect,
        [Endpoint]$OnZoom,
        [Endpoint]$OnLegendChange
    )

    if (-not $Script:AssetId) {
        throw 'PowerShellUniversal.Component.ECharts: the JavaScript bundle (index.<hash>.bundle.js) was not found next to the module, or the module was imported outside PowerShell Universal.'
    }
    # The steps: the props every chart has, then those of the parameters given; a warning for each parameter
    # the chart type or -Trend ignores; the event handlers last, so a wrong value registers none.
    # the parameters with a default go on their own: $PSBoundParameters holds only those the caller gave
    $props = New-UDEChartProp -Bound $PSBoundParameters -Data $Data -Id $Id -Type $Type -Height $Height -Theme $Theme -Zoom $Zoom -ZoomAxis $ZoomAxis -Renderer $Renderer -GaugeStyle $GaugeStyle -XAxisType $XAxisType
    $props += Get-UDEChartOptionalProp -Bound $PSBoundParameters -Data $props['data'] -Cmdlet $PSCmdlet
    Write-UDEChartTypeWarning -Bound $PSBoundParameters -Type $Type
    Write-UDEChartTrendWarning -Bound $PSBoundParameters -Type $Type
    $props += Register-UDEChartEvent -Bound $PSBoundParameters -Id $Id -Cmdlet $PSCmdlet
    $props
}
