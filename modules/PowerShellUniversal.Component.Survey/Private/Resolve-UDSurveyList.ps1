function Resolve-UDSurveyList {
    <#
    .SYNOPSIS
        Matches the list scripts with the fields of a definition and works out what each depends on.
    .PARAMETER Lists
        Field name (group.field in a repeating group) to list script (New-UDSurveyList).
    .PARAMETER Info
        Get-UDSurveyDefinitionInfo's result.
    .PARAMETER Outer
        Which of the names Context and Item are variables of the app: its list scripts can read them.
    .EXAMPLE
        Resolve-UDSurveyList -Lists $lists -Info $info
    .OUTPUTS
        System.Management.Automation.PSCustomObject per list: Field, Group, List, DependsOn (fields of the
        form) and ItemDependsOn (fields of the same entry).
    #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][hashtable]$Lists, [Parameter(Mandatory)][pscustomobject]$Info, [string[]]$Outer)

    $elements = $Info.Elements
    $find = { param($name, $group) $elements | Where-Object { $_.IsField -and $_.Name -eq $name -and [string]$_.Group -eq $group } | Select-Object -First 1 }
    $resolved = foreach ($key in $Lists.Keys | Sort-Object) {
        $group, $name = $key.Contains('.') -and -not (& $find $key '') ? ($key -split '\.', 2) : @('', $key)
        $field = & $find $name $group
        if (-not $field) { Stop-UDSurvey -Id 'LoadOptions' -Message ('-LoadOptions names the field {0}, which the form does not have. A field of a repeating group is group.field.' -f $key) }
        if (-not $field.HasChoices) { Stop-UDSurvey -Id 'LoadOptions' -Message ('-LoadOptions: {0} ({1}) is no field with options.' -f $key, $field.Type) }
        $list = $Lists[$key]
        $read = Get-UDSurveyDependency $list.Script
        if ($read.Unclear -and -not $list.DependsOn.Count) {
            Stop-UDSurvey -Id 'Dependency' -Message ('The list script of {0} uses {1} in a way that does not show which answers it needs. Read them as $EventData.Context.<field>, or name them with -DependsOn.' -f $key, $read.Unclear)
        }
        foreach ($bare in $read.Bare) {
            if ($bare.Part -notin $Outer -and (& $find $bare.Name ($bare.Part -eq 'Item' ? $group : ''))) { Stop-UDSurvey -Id 'Dependency' -Message ('The list script of {0} reads ${1}.{2}. In a list script use $EventData.{1}.{2}.' -f $key, $bare.Part, $bare.Name) }
        }
        $context = [System.Collections.Generic.List[string]]::new()
        $item = [System.Collections.Generic.List[string]]::new()
        $add = {
            param($wanted, $where, $target)
            $parent = & $find $wanted $where
            if (-not $parent) { return $false }
            if ($parent -eq $field) { Stop-UDSurvey -Id 'Dependency' -Message ('The list of {0} depends on {0} itself.' -f $key) }
            if ($parent.Name -notin $target) { $target.Add($parent.Name) }
            $true
        }
        $unknown = @(
            foreach ($wanted in $read.Context) { if (-not (& $add $wanted '' $context)) { '$EventData.Context.' + $wanted } }
            foreach ($wanted in $read.Item) { if (-not $group -or -not (& $add $wanted $group $item)) { '$EventData.Item.' + $wanted } }
            foreach ($wanted in $list.DependsOn) { if (-not ($group -and (& $add $wanted $group $item)) -and -not (& $add $wanted '' $context)) { "-DependsOn $wanted" } }
        )
        if ($unknown.Count) { Stop-UDSurvey -Id 'Dependency' -Message ('The list of {0} depends on {1}, which the form does not have there.' -f $key, ($unknown -join ', ')) }
        [pscustomobject]@{ Field = $field.Name; Group = [string]$field.Group; List = $list; DependsOn = $context.ToArray(); ItemDependsOn = $item.ToArray() }
    }
    Assert-UDSurveyListOrder -List @($resolved)
    $resolved
}
