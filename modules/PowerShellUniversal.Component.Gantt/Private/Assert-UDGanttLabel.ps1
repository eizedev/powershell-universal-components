function Assert-UDGanttLabel {
    <#
    .SYNOPSIS
        Stops on a key of -Labels the chart does not have.
    .PARAMETER Labels
        New-UDGantt's -Labels.
    .EXAMPLE
        Assert-UDGanttLabel -Labels @{ add = 'New step' }
    .OUTPUTS
        None.
    #>
    [CmdletBinding()]
    [OutputType([void])]
    param([Parameter(Mandatory)][hashtable]$Labels)
    # the keys of Components/labels.js; tests/powershell/Gantt.Tests.ps1 compares them
    $keys = 'chart', 'views', 'plan', 'roadmap', 'search', 'searchPlaceholder', 'types', 'add', 'newTask', 'tools', 'toolsFiltered', 'zoomIn', 'zoomOut', 'fit',
        'today', 'showTable', 'hideTable', 'openAll', 'closeAll', 'enlarge', 'reduce', 'fullScreen', 'exitFullScreen', 'export', 'exportXlsx', 'exportCsv',
        'exportJson', 'title', 'start', 'end', 'days', 'progress', 'type', 'kind', 'parent', 'dependsOn', 'dependency', 'dependencyKind', 'from', 'to', 'task', 'summary',
        'milestone', 'details', 'empty', 'close', 'collapse', 'expand', 'edit', 'delete', 'save', 'saving', 'savingWait', 'saved', 'moved', 'movedWith', 'savingLong',
        'saveUnknown', 'reloadPage', 'cancel', 'deleteTitle', 'deleteMany', 'deleteChildren', 'deleteNotLoaded', 'deleteWithLinks', 'deleteLink',
        'deleteLinks', 'deleted', 'deleteFailed', 'saveFailed', 'linkFailed', 'addChild', 'addBefore', 'addAfter', 'convert', 'cut', 'copy', 'paste', 'move',
        'moveUp', 'moveDown', 'indent', 'outdent', 'finishToStart', 'startToStart', 'finishToFinish', 'startToFinish', 'required', 'discard', 'discardYes',
        'discardNo', 'weekShort', 'quarterShort', 'noTasks', 'noMatch', 'notSearched', 'loading', 'loadFailed', 'editTask', 'calculated', 'noParent', 'noType', 'remove',
        'addLink', 'neededBy', 'brokenFinishToStart', 'brokenStartToStart', 'brokenFinishToFinish', 'brokenStartToFinish', 'brokenTask', 'endBeforeStart', 'progressRange', 'createFailed', 'createUnknown', 'createdLater', 'createdHidden',
        'kindFixed', 'taskGone', 'linkCircle', 'notLoaded', 'sortedOrder', 'exportPartly', 'detailFailed'
    $unknown = @($Labels.Keys | Where-Object { $_ -notin $keys })
    if ($unknown.Count) { throw (New-UDGanttError ('-Labels has no text {0}. It takes {1}.' -f ($unknown -join ', '), ($keys -join ', ')) 'Labels') }
}
