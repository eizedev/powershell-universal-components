function New-UDSurveyGroup {
    <#
    .SYNOPSIS
        Fields that belong together, or with -Repeat entries the reader adds and removes.
    .DESCRIPTION
        With -Repeat, $EventData.Context.<Name> is an array with one object per entry. Conditions and
        list scripts of its fields read the same entry as $Item.<field> and $EventData.Item.<field>.
    .PARAMETER Name
        The group's name.
    .PARAMETER Label
        The title above the group.
    .PARAMETER Content
        The fields.
    .PARAMETER VisibleIf
        Shows the group only while the condition holds. See New-UDSurveyField -VisibleIf.
    .PARAMETER Repeat
        The reader adds as many entries as needed, between -Minimum and -Maximum.
    .PARAMETER Minimum
        The smallest number of entries; the form starts with as many, and adds what -Context lacks. Default: 0.
    .PARAMETER Maximum
        The largest number of entries. Default: 100.
    .PARAMETER EntryTitle
        The title of an entry, e.g. 'Disk {panelIndex}'. {panel.<field>} shows an answer of the entry.
    .PARAMETER AddText
        The text of the button that adds an entry.
    .EXAMPLE
        New-UDSurveyGroup -Name disks -Label Disks -Repeat -Minimum 1 -Maximum 4 -EntryTitle 'Disk {panelIndex}' -Content {
            New-UDSurveyField -Name gb -Label 'Size in GB' -Type Number -Required
        }
    .OUTPUTS
        System.Management.Automation.PSCustomObject (type name UDSurvey.Group)
    #>
    # returns an object; changes no state
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    [OutputType([pscustomobject])]
    param(
        [Parameter(Mandatory)][ValidateScript({ Test-UDSurveyName $_ })][string]$Name,
        [string]$Label,
        [Parameter(Mandatory)][scriptblock]$Content,
        [AllowNull()][object]$VisibleIf,
        [switch]$Repeat,
        [ValidateRange(0, 100)][int]$Minimum = 0,
        [ValidateRange(1, 100)][int]$Maximum = 100,
        [string]$EntryTitle,
        [string]$AddText
    )
    if (-not $Repeat) {
        foreach ($parameter in 'Minimum', 'Maximum', 'EntryTitle', 'AddText') { if ($PSBoundParameters.ContainsKey($parameter)) { Stop-UDSurvey -Id 'GroupParameter' -Message ('{0}: -{1} needs -Repeat.' -f $Name, $parameter) } }
    }
    if ($Minimum -gt $Maximum) { Stop-UDSurvey -Id 'GroupParameter' -Message ('{0}: -Minimum {1} is larger than -Maximum {2}.' -f $Name, $Minimum, $Maximum) }
    $children = @(Get-UDSurveyContent -Content $Content -Kind Group, Field -Command 'New-UDSurveyGroup')
    $definition = [ordered]@{ type = $Repeat ? 'paneldynamic' : 'panel'; name = $Name; title = $Label; visibleIf = ConvertTo-UDSurveyCondition $VisibleIf }
    if (-not $Repeat) {
        $definition.elements = @($children.Definition)
        return New-UDSurveyElement -Kind Group -Definition $definition -Lists (Join-UDSurveyList -Element $children)
    }
    $fields = @(Get-UDSurveyLeaf -Definition $children.Definition)
    if (@($fields.type) -contains 'paneldynamic') { Stop-UDSurvey -Id 'GroupParameter' -Message ('{0}: a group with -Repeat cannot stand inside another one.' -f $Name) }
    # -ClearOn of a field names a field of the same entry first
    foreach ($field in $fields | Where-Object { $_.Contains('resetValueIf') }) {
        foreach ($sibling in $fields.name) { $field.resetValueIf = $field.resetValueIf -replace "\{$([regex]::Escape($sibling))\}", "{panel.$sibling}" }
    }
    $definition += [ordered]@{ templateElements = @($children.Definition); panelCount = $Minimum; minPanelCount = $Minimum; maxPanelCount = $Maximum; templateTitle = $EntryTitle; addPanelText = $AddText }
    New-UDSurveyElement -Kind Group -Definition $definition -Lists (Join-UDSurveyList -Element $children -Prefix "$Name.")
}
