function New-UDSurvey {
    <#
    .SYNOPSIS
        A form of one or more steps whose fields depend on each other.
    .DESCRIPTION
        Built on the SurveyJS Form Library (MIT). The browser keeps the answers, so conditions, Back and
        skipped steps need no script. The scripts get the answers as $EventData.Context: the visible
        ones, by field name; dates as yyyy-MM-dd, date and time as yyyy-MM-ddTHH:mm. The answers come
        from the browser: check in -OnFinish what must be true.

        Get-UDElement returns context (the visible answers without signatures) and currentStep (the
        name of the step).

        Light and dark follow the app; colours, sizes and fonts are theme tokens (--psu-survey-*, then
        --psu-chart-*).
    .PARAMETER Id
        Component id. Default: a new GUID.
    .PARAMETER Content
        New-UDSurveyStep, or fields and groups directly for a form of one step.
    .PARAMETER Definition
        A SurveyJS definition, in place of -Content: JSON text, its lines from Get-Content, a hashtable or
        an object. Keys keep their case. Keys and types SurveyJS does not know and broken expressions are
        an error that names the place.
    .PARAMETER LoadOptions
        The list scripts of a -Definition, by field name: @{ cluster = { Get-Cluster } }, for a field of a
        repeating group 'group.field'. In place of a script also @{ Script = { ... }; DependsOn = ...;
        ValueProperty = ...; LabelProperty = ... } (see New-UDSurveyField, also for what a script can use).
    .PARAMETER Context
        Answers to start with, by field name: a hashtable, an object, a row or the JSON of a saved draft.
        Only what the form uses goes to the browser: its fields, its computed values, and names its
        texts and conditions read. A name that a condition of the form reads can be seen there. Take braces
        out of a label, help text, placeholder, message or HTML made from data: {name} in it reads that
        answer. In a value or an option it does not.
    .PARAMETER ActiveStep
        The name of the step to start on.
    .PARAMETER ClearDependent
        Clears an answer whose list depends on a field that changes. Without it the answer stays while
        the new list still offers it.
    .PARAMETER AllowedUrl
        Addresses besides this PSU server from which the form may load choices, images and videos, e.g.
        'https://cmdb.example.com/api/'. Everything below such an address is allowed. Choices are never
        loaded through a redirect; a picture or video of an allowed server may be redirected by it.
    .PARAMETER Review
        Shows all answers once more before Finish.
    .PARAMETER FinishText
        The text of the Finish button.
    .PARAMETER Locale
        The language of the form's own texts, e.g. de. Default: the browser's.
    .PARAMETER Labels
        Texts of the form's own controls, any of: back, next, review, edit, required, loading, waiting,
        listFailed, retry, checkFailed, finishFailed, pageGone, finished, notAllowed, step, select, add, remove.
        notAllowed takes {address}, step takes {number}, {count} and {name}.
    .PARAMETER ClassName
        CSS class of the outer element.
    .PARAMETER Style
        CSS styles of the outer element.
    .PARAMETER OnValidateStep
        Runs on Next, and before Finish for the last step and for each one whose answers, or those of a step
        before it, it has not accepted yet. $EventData: Context (all visible answers), CurrentStep. Return
        nothing when all is well, or New-UDSurveyError; PSU's New-UDValidationResult works too.
    .PARAMETER OnStepChange
        Runs after every change of step, Back included: save a draft here. $EventData: Context,
        CurrentStep, PreviousStep.
    .PARAMETER OnFinish
        Runs once all steps are valid, also when a trigger or a time limit of a definition ends the form.
        $EventData: Context. Return nothing, New-UDSurveyError or New-UDValidationResult (the form stays),
        or PSU components that replace the form. Every hashtable in the output goes to the browser, also
        one read from data, and is shown when it looks like a component; text, numbers and other data
        stay on the server. An error that ends the script keeps the form filled. A command that only
        writes its error does not end it: set
        $ErrorActionPreference = 'Stop' first. PSU shows the reader the text of an error in a script;
        New-PSUApp -DisableErrorToast turns that off.
    .EXAMPLE
        New-UDSurvey -Content {
            New-UDSurveyField -Name vcenter -Type Select -Required -LoadOptions { Get-VCenterName }
            New-UDSurveyField -Name datacenter -Type Select -HideWhenEmpty -LoadOptions {
                if ($EventData.Context.vcenter -in (Get-VCenterName)) { Get-DatacenterName -VCenter $EventData.Context.vcenter }
            }
        } -OnFinish {
            [string]$vcenter = $EventData.Context.vcenter
            if ($vcenter -notin (Get-VCenterName)) { return New-UDSurveyError -Field vcenter -Message 'Choose a vCenter of the list.' }
            Show-UDToast -Message $vcenter
        }

        Each script checks an answer against what it may be before it uses it. An answer is what the
        browser sent, perhaps a list: [string] makes it one text, so -match and -in check all of it.
    .EXAMPLE
        New-UDSurvey -Definition (Get-Content ./order.json) -LoadOptions @{ site = { Get-SiteName } } -OnFinish {
            [string]$site = $EventData.Context.site
            if ($site -notin (Get-SiteName)) { return New-UDSurveyError -Field site -Message 'Choose a site of the list.' }
            Add-Order -Site $site
        }

        A form from a SurveyJS definition.
    .EXAMPLE
        $draft = Get-Draft -User $User
        New-UDSurvey -Context $draft.Answers -ActiveStep $draft.Step -Content {
            New-UDSurveyStep -Name who -Label 'Who' -Content { New-UDSurveyField -Name account -Label 'Account' -Required }
            New-UDSurveyStep -Name why -Label 'Why' -Content { New-UDSurveyField -Name reason -Type Multiline -Label 'Reason' }
        } -OnStepChange {
            Save-Draft -User $User -Answers ($EventData.Context | ConvertTo-Json -Depth 5) -Step $EventData.CurrentStep
        } -OnValidateStep {
            [string]$account = $EventData.Context.account
            if ($EventData.CurrentStep -eq 'who' -and $account -notin (Get-AccountName)) { New-UDSurveyError -Field account -Message 'This account does not exist.' }
        } -OnFinish {
            [string]$account = $EventData.Context.account
            if ($account -notin (Get-AccountName)) { return New-UDSurveyError -Field account -Message 'This account does not exist.' }
            Add-Request -User $User -Account $account -Reason ([string]$EventData.Context.reason)
        }

        Saves a draft with every change of step, starts with the last one, and checks a step on the server.
    .OUTPUTS
        System.Collections.Hashtable - the component for PSU to render.
    #>
    # returns the component's description for PSU; changes no state, so no ShouldProcess
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding(DefaultParameterSetName = 'Content')]
    [OutputType([hashtable])]
    param(
        [string]$Id = [guid]::NewGuid().ToString(),
        [Parameter(Mandatory, ParameterSetName = 'Content')][scriptblock]$Content,
        [Parameter(Mandatory, ParameterSetName = 'Definition')][object]$Definition,
        [Parameter(ParameterSetName = 'Definition')][hashtable]$LoadOptions = @{},
        [AllowNull()][object]$Context,
        [string]$ActiveStep,
        [switch]$ClearDependent,
        [ValidateScript({ Test-PSUComponentAddress $_ })][string[]]$AllowedUrl,
        [switch]$Review,
        [string]$FinishText,
        [string]$Locale,
        [hashtable]$Labels,
        [string]$ClassName,
        [hashtable]$Style,
        [Endpoint]$OnValidateStep,
        [Endpoint]$OnStepChange,
        [Endpoint]$OnFinish
    )
    if ($Content) {
        $form = Get-UDSurveyContentDefinition -Content $Content
        $json, $info, $lists = (ConvertTo-Json -InputObject $form.Definition -Depth 40 -Compress), $form.Info, $form.Lists
    }
    else {
        $json = ConvertTo-UDSurveyDefinitionText $Definition
        $info, $lists = (Get-UDSurveyDefinitionInfo -Definition $json), @{}
        foreach ($name in $LoadOptions.Keys) { $lists[$name] = New-UDSurveyList -Field $name -Value $LoadOptions[$name] }
    }
    if ($ActiveStep -and $ActiveStep -notin $info.Steps) {
        $steps = @($info.Steps | Where-Object { $_ })
        Stop-UDSurvey -Id 'ActiveStep' -Message ('-ActiveStep {0}: {1}' -f $ActiveStep, ($steps ? 'the steps are {0}.' -f ($steps -join ', ') : 'no step of this form has a name.'))
    }
    if ($Labels) { Assert-UDSurveyLabel -Labels $Labels }
    $component = @{
        type           = 'ud-survey'
        id             = $Id
        assetId        = $Script:AssetId
        isPlugin       = $true
        # JSON text: PSU would change the case of the keys and field names inside an object
        definition     = $json
        context        = ConvertTo-UDSurveyContext $Context -Info $info
        clearDependent = $ClearDependent.IsPresent
        review         = $Review.IsPresent
        allowedUrl     = @($AllowedUrl | Where-Object { $_ })
    }
    if ($Definition) { Write-UDSurveyNameWarning -Info $info -Context $component.context }
    foreach ($name in 'ActiveStep', 'FinishText', 'Locale', 'Labels', 'ClassName', 'Style') {
        if ($PSBoundParameters.ContainsKey($name)) { $component[$name.Substring(0, 1).ToLowerInvariant() + $name.Substring(1)] = $PSBoundParameters[$name] }
    }
    $outer = 'Context', 'Item' | Where-Object { $PSCmdlet.SessionState.PSVariable.Get($_) }
    $props = Register-UDSurveyEndpoint -Bound $PSBoundParameters -List @(Resolve-UDSurveyList -Lists $lists -Info $info -Outer $outer) -Id $Id -Cmdlet $PSCmdlet
    foreach ($key in $props.Keys) { $component[$key] = $props[$key] }
    $component
}
