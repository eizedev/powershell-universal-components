<#
.SYNOPSIS
    Runs the list scripts of a survey example for every answer they can get.
.DESCRIPTION
    The site has no server that could run a list script while a reader fills in the form. Build-Site.ps1
    dot-sources this file and calls the function where the example's variables still exist; survey.js
    then picks the list that belongs to the reader's answers. The answers a list depends on must come
    from fields with options.
.PARAMETER Component
    What New-UDSurvey returned.
.EXAMPLE
    Get-SurveyListAnswer -Component $props
.OUTPUTS
    System.Collections.Hashtable: the prop of each list script to its lists, by the JSON of the answers
    it depends on.
#>
function Get-SurveyListAnswer {
    param([Parameter(Mandatory)][hashtable]$Component)

    $fields = ($Component.definition | ConvertFrom-Json).pages.elements
    $waiting = @($Component.lists | ConvertFrom-Json)
    $answers = @{}
    # every combination of answers so far
    $contexts = @(@{})
    while ($waiting) {
        $list = $waiting | Where-Object { -not @($_.dependsOn | Where-Object { $_ -in $waiting.field }) } | Select-Object -First 1
        if ($list.group) { throw "The list of $($list.field) stands in a repeating group, which the examples do not support." }
        foreach ($name in $list.dependsOn | Where-Object { -not $contexts[0].ContainsKey($_) }) {
            $choices = ($fields | Where-Object name -EQ $name).choices
            if (-not $choices) { throw "The list of $($list.field) depends on $name, which has no fixed options." }
            $contexts = @(foreach ($context in $contexts) { foreach ($choice in $choices) { $context + @{ $name = $choice.value ?? $choice } } })
        }
        # the text of the endpoint again: made in the module, it would not see the example's variables
        $script = [scriptblock]::Create($Component[$list.prop].ScriptBlock.ToString())
        $lists = @{}
        $contexts = @(foreach ($context in $contexts) {
                $key = ConvertTo-Json -InputObject @($list.dependsOn | ForEach-Object { $context[$_] }) -Compress
                $EventData = [pscustomobject]@{ Context = [pscustomobject]$context }
                $lists[$key] ??= @(& $script | ConvertFrom-Json)
                # an empty list hides its field: what depends on it gets $null
                foreach ($choice in ($lists[$key].Count ? $lists[$key] : @($null))) { $context + @{ $list.field = $choice.value ?? $choice } }
            })
        $answers[$list.prop] = $lists
        $waiting = @($waiting | Where-Object { $_ -ne $list })
    }
    $answers
}
