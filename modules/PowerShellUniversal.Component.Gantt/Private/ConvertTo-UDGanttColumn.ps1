function ConvertTo-UDGanttColumn {
    <#
    .SYNOPSIS
        The columns of -Columns as a list of { name, label, width, align, format }.
    .PARAMETER InputObject
        Names, or a dictionary: name = label, or name = @{ label; width; align; format }.
    .EXAMPLE
        ConvertTo-UDGanttColumn -InputObject ([ordered]@{ title = 'Step'; cost = @{ label = 'Cost'; format = 'currency:EUR'; align = 'end' } })
    .OUTPUTS
        System.Management.Automation.PSCustomObject[]
    #>
    [CmdletBinding()]
    [OutputType([pscustomobject[]])]
    param([AllowNull()][object]$InputObject)
    $columns = foreach ($item in (ConvertTo-PSUComponentNameList -InputObject $InputObject -LabelKey 'label')) {
        $column = [ordered]@{ name = $item.name }
        $given = if ($InputObject -is [System.Collections.IDictionary]) { $InputObject[$item.name] }
        # a name without a label keeps the chart's own word for it
        if ($InputObject -is [System.Collections.IDictionary] -and $item.label) { $column.label = $item.label }
        if ($given -is [System.Collections.IDictionary]) {
            $unknown = @($given.Keys | Where-Object { $_ -notin 'label', 'width', 'align', 'format' })
            if ($unknown) { throw [System.ArgumentException]::new(('-Columns: {0} of the column {1} is unknown. A column takes label, width, align and format.' -f ($unknown -join ', '), $item.name), 'Columns') }
            if ($given['align'] -and $given['align'] -notin 'start', 'center', 'end') { throw [System.ArgumentException]::new(('-Columns: align of the column {0} is start, center or end.' -f $item.name), 'Columns') }
            if ($given['width']) { $column.width = [int]$given['width'] }
            if ($given['align']) { $column.align = ([string]$given['align']).ToLowerInvariant() }
            if ($given['format']) { $column.format = [string]$given['format'] }
        }
        [pscustomobject]$column
    }
    , @($columns)
}
