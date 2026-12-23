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
        ValueProperty = ...; LabelProperty = ... } (see New-UDSurveyField).
    .PARAMETER Context
        Answers to start with, by field name: a hashtable, an object, a row or the JSON of a saved draft.
    .PARAMETER ActiveStep
        The name of the step to start on.
    .PARAMETER ClearDependent
        Clears an answer whose list depends on a field that changes. Without it the answer stays while
        the new list still offers it.
    .PARAMETER AllowedUrl
        Addresses besides this PSU server from which the form may load choices, images and videos, e.g.
        'https://cmdb.example.com/api/'. Everything below such an address is allowed.
    .PARAMETER Review
        Shows all answers once more before Finish.
    .PARAMETER FinishText
        The text of the Finish button.
    .PARAMETER Locale
        The language of the form's own texts, e.g. de. Default: the browser's.
    .PARAMETER Labels
        Texts of the form's own controls, any of: back, next, review, edit, required, loading, waiting,
        listFailed, retry, checkFailed, finishFailed, finished, notAllowed, step, select, add, remove.
    .PARAMETER ClassName
        CSS class of the outer element.
    .PARAMETER Style
        CSS styles of the outer element.
    .PARAMETER OnValidateStep
        Runs on Next and before Finish. $EventData: Context, CurrentStep. Return nothing when all is
        well, or New-UDSurveyError; New-UDValidationResult works too.
    .PARAMETER OnStepChange
        Runs after every change of step, Back included: save a draft here. $EventData: Context,
        CurrentStep, PreviousStep.
    .PARAMETER OnFinish
        Runs once all steps are valid. $EventData: Context. Return nothing, New-UDSurveyError (the form
        stays), or components that replace the form. An error in the script keeps the form filled.
    .EXAMPLE
        New-UDSurvey -Content {
            New-UDSurveyField -Name vcenter -Type Select -Required -LoadOptions { Get-VCenterName }
            New-UDSurveyField -Name datacenter -Type Select -HideWhenEmpty -LoadOptions { Get-DatacenterName -VCenter $EventData.Context.vcenter }
        } -OnFinish { Show-UDToast -Message $EventData.Context.vcenter }
    .EXAMPLE
        New-UDSurvey -Definition (Get-Content ./order.json) -LoadOptions @{ site = { Get-SiteName } } -OnFinish { Add-Order $EventData.Context }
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
        [ValidateScript({ Test-UDSurveyAddress $_ })][string[]]$AllowedUrl,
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
    if ($ActiveStep -and '' -notin $info.Steps -and $ActiveStep -notin $info.Steps) { Stop-UDSurvey -Id 'ActiveStep' -Message ('-ActiveStep {0}: the steps are {1}.' -f $ActiveStep, ($info.Steps -join ', ')) }
    $component = @{
        type           = 'ud-survey'
        id             = $Id
        assetId        = $Script:AssetId
        isPlugin       = $true
        # JSON text: PSU would change the case of the keys and field names inside an object
        definition     = $json
        context        = ConvertTo-UDSurveyContext $Context
        clearDependent = $ClearDependent.IsPresent
        review         = $Review.IsPresent
        allowedUrl     = @($AllowedUrl | Where-Object { $_ })
    }
    foreach ($name in 'ActiveStep', 'FinishText', 'Locale', 'Labels', 'ClassName', 'Style') {
        if ($PSBoundParameters.ContainsKey($name)) { $component[$name.Substring(0, 1).ToLowerInvariant() + $name.Substring(1)] = $PSBoundParameters[$name] }
    }
    $props = Register-UDSurveyEndpoint -Bound $PSBoundParameters -List @(Resolve-UDSurveyList -Lists $lists -Info $info) -Id $Id -Cmdlet $PSCmdlet
    foreach ($key in $props.Keys) { $component[$key] = $props[$key] }
    $component
}
