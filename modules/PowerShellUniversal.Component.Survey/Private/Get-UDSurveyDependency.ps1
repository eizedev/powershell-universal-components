function Get-UDSurveyDependency {
    <#
    .SYNOPSIS
        The answers a list script reads, so its list loads again when one of them changes.
    .DESCRIPTION
        Finds every $EventData.Context.<field> and $EventData.Item.<field>, also with ['field']. The
        script is read, not run. A test whether the answers exist at all (if ($EventData.Context)) reads
        no field. Any other use, such as handing $EventData.Context to a function, hides which fields
        the script needs: Unclear then holds that part of the script. Bare holds what it reads as
        $Context.<field> or $Item.<field>, which only the conditions of a form know, unless the script
        may set that variable itself.
    .PARAMETER ScriptBlock
        The list script.
    .EXAMPLE
        Get-UDSurveyDependency { Get-Cluster -Site $EventData.Context.site }
    .OUTPUTS
        System.Management.Automation.PSCustomObject with Context, Item (field names), Unclear and Bare.
    #>
    [CmdletBinding()]
    [OutputType([pscustomobject])]
    param([Parameter(Mandatory, Position = 0)][scriptblock]$ScriptBlock)

    $names = @{ Context = [System.Collections.Generic.List[string]]::new(); Item = [System.Collections.Generic.List[string]]::new() }
    $unclear = $null
    $variables = $ScriptBlock.Ast.FindAll({ $args[0] -is [System.Management.Automation.Language.VariableExpressionAst] -and $args[0].VariablePath.UserPath -match '^(using:)?EventData$' }, $true)
    foreach ($variable in $variables) {
        $part = (Get-UDSurveyMemberName -Ast $variable.Parent).Name
        # $EventData.<something else> does not concern the list; $EventData as a whole may
        if ($part -and -not $names.ContainsKey($part)) { continue }
        $answers = $part ? $variable.Parent : $variable
        $field = if ($part) { (Get-UDSurveyMemberName -Ast $answers.Parent).Name }
        if ($field -and $field -ne 'PSObject' -and $answers.Parent.Extent.StartOffset -eq $answers.Extent.StartOffset) { if ($field -notin $names[$part]) { $names[$part].Add($field) } }
        elseif (-not (Test-UDSurveyExistenceCheck -Ast $answers)) { $unclear ??= $answers.Extent.Text }
    }
    # an assignment, foreach, param, or a command that sets it by name (Set-Variable item, -PipelineVariable item)
    $own = @($ScriptBlock.Ast.FindAll({ $args[0] -is [System.Management.Automation.Language.AssignmentStatementAst] -or $args[0] -is [System.Management.Automation.Language.ForEachStatementAst] -or $args[0] -is [System.Management.Automation.Language.ParameterAst] -or ($args[0] -is [System.Management.Automation.Language.StringConstantExpressionAst] -and $args[0].Value -in 'Context', 'Item' -and $args[0].Parent -is [System.Management.Automation.Language.CommandAst]) }, $true) | ForEach-Object {
            if ($_ -is [System.Management.Automation.Language.StringConstantExpressionAst]) { $_.Value }
            else { ($_ -is [System.Management.Automation.Language.AssignmentStatementAst] ? $_.Left : ($_ -is [System.Management.Automation.Language.ParameterAst] ? $_.Name : $_.Variable)).FindAll({ $args[0] -is [System.Management.Automation.Language.VariableExpressionAst] }, $true).VariablePath.UserPath }
        })
    $bare = $ScriptBlock.Ast.FindAll({ $args[0] -is [System.Management.Automation.Language.MemberExpressionAst] -and $args[0].Expression -is [System.Management.Automation.Language.VariableExpressionAst] -and $args[0].Expression.VariablePath.UserPath -in 'Context', 'Item' }, $true)
    [pscustomobject]@{ Context = $names.Context.ToArray(); Item = $names.Item.ToArray(); Unclear = $unclear; Bare = @($bare | ForEach-Object { [pscustomobject]@{ Part = $_.Expression.VariablePath.UserPath; Name = [string]$_.Member.Value } } | Where-Object { $_.Name -and $_.Part -notin $own }) }
}
