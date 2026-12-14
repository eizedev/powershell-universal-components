function New-UDEventCalendarHistory {
    <#
    .SYNOPSIS
        The last runs of a job as bars, for the detail panel of New-UDEventCalendar.
    .DESCRIPTION
        Use it as a value in the -Details of ConvertTo-UDEventCalendarData: one bar per run, its height
        the run's duration (or any other value), a labelled dashed line at -Planned. A run longer than
        -Planned times -SlowFactor is marked slow (over plan), a failed run failed; each state has its own
        fill and a legend names them. Each bar shows its label, value and state on hover and keyboard
        focus. The block's name in -Details is its title: name it after the question it answers, such as
        'How long did the last 10 runs take?'.
    .PARAMETER Runs
        The runs, oldest first: objects or hashtables. The last 100 are kept, so a long history does not
        grow the page. Without runs (a job that never ran) the panel leaves the block out.
    .PARAMETER Value
        The column with the bar's value. Default: Value. A run whose value is not a number is left out
        with a warning that names its position.
    .PARAMETER Failed
        The column that is true for a failed run. Default: Failed.
    .PARAMETER Label
        The column with a run's label (its date). Default: Label.
    .PARAMETER Planned
        The planned value, drawn as a line. Without it no run is marked slow.
    .PARAMETER SlowFactor
        A run is slow above -Planned times this. Default: 1.15.
    .PARAMETER Unit
        The unit after a value, e.g. min.
    .EXAMPLE
        New-UDEventCalendarHistory -Runs $history -Value Minutes -Failed Failed -Label Day -Planned 45 -Unit min
    .OUTPUTS
        System.Management.Automation.PSCustomObject (type name UDEventCalendar.History)
    #>
    # describes bars for the panel; changes no state, so no ShouldProcess
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    [OutputType([pscustomobject])]
    param(
        [Parameter(Mandatory)][AllowNull()][object]$Runs,
        [string]$Value = 'Value',
        [string]$Failed = 'Failed',
        [string]$Label = 'Label',
        [double]$Planned,
        [ValidateRange(1, 100)][double]$SlowFactor = 1.15,
        [string]$Unit
    )
    $hasPlanned = $PSBoundParameters.ContainsKey('Planned')
    $position = 0
    $notNumber = [System.Collections.Generic.List[int]]::new()
    $list = foreach ($run in (ConvertTo-PSUComponentData -InputObject $Runs)) {
        $position++
        $v = $run.PSObject.Properties[$Value]
        if (-not $v -or $null -eq $v.Value) { continue }
        $number = $v.Value -as [double]
        if ($null -eq $number) { $notNumber.Add($position); continue }
        $f = $run.PSObject.Properties[$Failed]
        $l = $run.PSObject.Properties[$Label]
        $state = if ($f -and $f.Value -eq $true) { 'failed' } elseif ($hasPlanned -and $number -gt $Planned * $SlowFactor) { 'slow' } else { 'ok' }
        [pscustomobject]@{ value = $number; state = $state; label = if ($l -and $null -ne $l.Value) { [string]$l.Value } else { '' } }
    }
    if ($notNumber.Count) {
        Write-Warning ('New-UDEventCalendarHistory: run(s) {0} left out whose column {1} is not a number.' -f ($notNumber -join ', '), $Value)
    }
    $list = @($list)
    if ($list.Count -gt 100) { $list = $list[-100..-1] }
    $history = [ordered]@{ PSTypeName = 'UDEventCalendar.History'; runs = $list; unit = $Unit }
    if ($hasPlanned) { $history.planned = $Planned }
    [pscustomobject]$history
}
