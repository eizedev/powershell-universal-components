function New-UDSurveyField {
    <#
    .SYNOPSIS
        One field of a survey.
    .DESCRIPTION
        Goes into -Content of New-UDSurvey, New-UDSurveyStep or New-UDSurveyGroup. Parameters also come
        from the pipeline by name, so a form can live in a table: one row per field. Empty cells count
        as not given; columns such as Required hold booleans, which text from a CSV file is not.
    .PARAMETER Name
        The field's name: its key in $EventData.Context.
    .PARAMETER Type
        The input. Default: Text.
    .PARAMETER Label
        The visible label. Default: the name.
    .PARAMETER HelperText
        A note under the label.
    .PARAMETER Placeholder
        A grey example in the empty field.
    .PARAMETER Value
        The answer the form starts with. -Context of New-UDSurvey wins over it. A Switch starts off
        without it, so conditions and scripts read $false.
    .PARAMETER Options
        Fixed options: values, New-UDSelectOption, or rows with -ValueProperty and -LabelProperty.
    .PARAMETER LoadOptions
        A script that returns the options. It gets the answers as $EventData.Context, in a repeating
        group the entry as $EventData.Item, and runs again when a field it reads that way changes. It
        waits for required fields and for fields that have a list of their own; other empty answers
        arrive as $null, as do hidden ones. It can use the variables and functions of the app's script
        and the variables of the page, but neither a loop's variable nor a function made in the page. An
        error in the script shows a message and Retry; its text goes to PSU's log, not to the reader.
    .PARAMETER ValueProperty
        The column of a row that holds the option's value.
    .PARAMETER LabelProperty
        The column of a row that holds the option's label. Default: the value.
    .PARAMETER DependsOn
        The fields -LoadOptions needs, when the script reads them in a way the module cannot see.
    .PARAMETER HideWhenEmpty
        Hides the field when its list has loaded and is empty.
    .PARAMETER ClearOn
        Clears this answer whenever one of these fields changes or is emptied.
    .PARAMETER VisibleIf
        Shows the field only while the condition holds, e.g. { $Context.engine -eq 'mssql' }. The browser
        evaluates it, so it knows fields ($Context.<field>, in a repeating group $Item.<field>), fixed
        values, -eq -ne -gt -ge -lt -le -in -contains -and -or -not and brackets, but no variables. A
        larger or smaller than never holds for an empty field. A value in quotes compares texts, larger
        and smaller by character code; two fields that look like numbers compare as numbers. A string is
        a SurveyJS expression.
    .PARAMETER RequiredIf
        Makes the field mandatory while the condition holds.
    .PARAMETER EnableIf
        Allows input only while the condition holds.
    .PARAMETER Required
        The reader must answer. A switch must be on.
    .PARAMETER Pattern
        A JavaScript regular expression the text must match.
    .PARAMETER PatternMessage
        The message when it does not.
    .PARAMETER Minimum
        The smallest number or the earliest date.
    .PARAMETER Maximum
        The largest number or the latest date.
    .PARAMETER SameLine
        Puts the field beside the previous one, where the window is wide enough.
    .EXAMPLE
        New-UDSurveyField -Name change -Label 'Change number' -Required -VisibleIf { $Context.env -eq 'prod' } -Pattern '^CHG\d{7}$' -PatternMessage 'CHG and seven digits.'
    .EXAMPLE
        New-UDSurveyField -Name cluster -Type Select -HideWhenEmpty -LoadOptions {
            if ($EventData.Context.datacenter -in (Get-DatacenterName)) { Get-Cluster -Location $EventData.Context.datacenter }
        }

        The script checks the answer, which comes from the browser, before it uses it.
    .OUTPUTS
        System.Management.Automation.PSCustomObject (type name UDSurvey.Field)
    #>
    # returns an object; changes no state
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    [OutputType([pscustomobject])]
    param(
        [Parameter(Mandatory, ValueFromPipelineByPropertyName)][ValidateScript({ Test-UDSurveyName $_ })][string]$Name,
        [Parameter(ValueFromPipelineByPropertyName)][ValidateSet('Text', 'Multiline', 'Number', 'Email', 'Date', 'DateTime', 'Select', 'MultiSelect', 'Radio', 'Checkbox', 'ButtonGroup', 'Switch', 'Slider')][string]$Type = 'Text',
        [Parameter(ValueFromPipelineByPropertyName)][string]$Label,
        [Parameter(ValueFromPipelineByPropertyName)][string]$HelperText,
        [Parameter(ValueFromPipelineByPropertyName)][string]$Placeholder,
        [Parameter(ValueFromPipelineByPropertyName)][AllowNull()][object]$Value,
        [Parameter(ValueFromPipelineByPropertyName)][AllowNull()][AllowEmptyCollection()][object[]]$Options,
        [Parameter(ValueFromPipelineByPropertyName)][AllowNull()][scriptblock]$LoadOptions,
        [Parameter(ValueFromPipelineByPropertyName)][string]$ValueProperty,
        [Parameter(ValueFromPipelineByPropertyName)][string]$LabelProperty,
        [Parameter(ValueFromPipelineByPropertyName)][AllowNull()][AllowEmptyString()][string[]]$DependsOn,
        [Parameter(ValueFromPipelineByPropertyName)][switch]$HideWhenEmpty,
        [Parameter(ValueFromPipelineByPropertyName)][AllowNull()][AllowEmptyString()][string[]]$ClearOn,
        [Parameter(ValueFromPipelineByPropertyName)][AllowNull()][object]$VisibleIf,
        [Parameter(ValueFromPipelineByPropertyName)][AllowNull()][object]$RequiredIf,
        [Parameter(ValueFromPipelineByPropertyName)][AllowNull()][object]$EnableIf,
        [Parameter(ValueFromPipelineByPropertyName)][switch]$Required,
        [Parameter(ValueFromPipelineByPropertyName)][string]$Pattern,
        [Parameter(ValueFromPipelineByPropertyName)][string]$PatternMessage,
        [Parameter(ValueFromPipelineByPropertyName)][AllowNull()][object]$Minimum,
        [Parameter(ValueFromPipelineByPropertyName)][AllowNull()][object]$Maximum,
        [Parameter(ValueFromPipelineByPropertyName)][switch]$SameLine
    )
    process {
        # for a pipeline row without a column, $PSBoundParameters still holds the previous row's value; the variable does not
        $given = @{}
        foreach ($parameter in $PSBoundParameters.Keys) { $given[$parameter] = $ExecutionContext.SessionState.PSVariable.GetValue($parameter) }
        Assert-UDSurveyFieldParameter -Bound $given -Type $Type
        # SurveyJS type and, for a text field, the browser's input type
        $question, $inputType = @{
            Text = 'text', $null; Multiline = 'comment', $null; Number = 'text', 'number'; Email = 'text', 'email'; Date = 'text', 'date'; DateTime = 'text', 'datetime-local'
            Select = 'dropdown', $null; MultiSelect = 'tagbox', $null; Radio = 'radiogroup', $null; Checkbox = 'checkbox', $null; ButtonGroup = 'buttongroup', $null
            Switch = 'boolean', $null; Slider = 'slider', $null
        }[$Type]
        $definition = [ordered]@{
            type = $question; name = $Name; title = $Label; description = $HelperText; inputType = $inputType; placeholder = $Placeholder
            defaultValue = (ConvertTo-UDSurveyFieldValue -Value $Value -Type $Type -Parameter Value) ?? ($Type -eq 'Switch' ? $false : $null)
            min = ConvertTo-UDSurveyFieldValue -Value $Minimum -Type $Type -Parameter Minimum
            max = ConvertTo-UDSurveyFieldValue -Value $Maximum -Type $Type -Parameter Maximum
            visibleIf = ConvertTo-UDSurveyCondition $VisibleIf; requiredIf = ConvertTo-UDSurveyCondition $RequiredIf; enableIf = ConvertTo-UDSurveyCondition $EnableIf
        }
        if ($null -ne $definition.min -and $null -ne $definition.max -and $definition.min -gt $definition.max) { Stop-UDSurvey -Id 'FieldParameter' -Message ('{0}: -Minimum {1} is more than -Maximum {2}.' -f $Name, $definition.min, $definition.max) }
        if ($Type -eq 'Switch') { $definition.displayMode = 'switch' }
        if ($Required) { $definition[($Type -eq 'Switch' ? 'requireTrue' : 'isRequired')] = $true }
        if ($SameLine) { $definition.startWithNewLine = $false }
        if ($HideWhenEmpty) { $definition.hideIfChoicesEmpty = $true }
        $choices = @(ConvertTo-UDSurveyOption -Option ($Options | Where-Object { "$_" }) -ValueProperty $ValueProperty -LabelProperty $LabelProperty)
        if ($choices.Count) { $definition.choices = $choices }
        # true at every change of the field, so SurveyJS clears the answer each time
        $definition.resetValueIf = ($ClearOn | Where-Object { $_ } | ForEach-Object { '{{{0}}} notempty or {{{0}}} empty' -f $_ }) -join ' or '
        $problem = $Pattern ? (Get-UDSurveyPatternProblem -Pattern $Pattern) : $null
        if ($problem) { Stop-UDSurvey -Id 'Pattern' -Message ('{0}: {1}' -f $Name, $problem) }
        if ($Pattern) { $definition.validators = @([ordered]@{ type = 'regex'; regex = $Pattern }); if ($PatternMessage) { $definition.validators[0].text = $PatternMessage } }
        $lists = @{}
        if ($LoadOptions) { $lists[$Name] = New-UDSurveyList -Field $Name -Value @{ Script = $LoadOptions; DependsOn = $DependsOn; ValueProperty = $ValueProperty; LabelProperty = $LabelProperty } }
        New-UDSurveyElement -Kind Field -Definition $definition -Lists $lists
    }
}
