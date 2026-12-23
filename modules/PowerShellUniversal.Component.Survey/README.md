# PowerShellUniversal.Component.Survey

Forms for PowerShell Universal apps whose fields depend on each other, built on the
[SurveyJS Form Library](https://github.com/surveyjs/survey-library). One request can order several servers, each
with its own fields. A list loads from PowerShell once the answers it needs are there. A field or a whole step shows
only when it applies. Checks in the browser and in PowerShell, a review before sending, and the app's light and dark
theme come with it. It adds to PSU's own form and stepper and does not replace them.

```powershell
$clusters = @{ Berlin = 'BER-A', 'BER-B'; Paris = 'PAR-A' }
New-UDSurvey -FinishText 'Create' -Content {
    New-UDSurveyField -Name site -Type Select -Label 'Site' -Required -Options 'Berlin', 'Paris'
    New-UDSurveyField -Name cluster -Type Select -Label 'Cluster' -Required -LoadOptions { $clusters[[string]$EventData.Context.site] }
    New-UDSurveyField -Name backup -Type Switch -Label 'Backup'
    New-UDSurveyField -Name keep -Type Number -Label 'Keep backups (days)' -VisibleIf { $Context.backup }
} -OnFinish {
    $answers = $EventData.Context
    [string]$cluster = $answers.cluster
    if ($cluster -notin $clusters[[string]$answers.site]) { return New-UDSurveyError -Field cluster -Message 'Choose a cluster of the site.' }
    New-Machine -Cluster $cluster
}
```

A form can also come from a SurveyJS definition in JSON (`-Definition`) or from the rows of a table.

Supported and tested versions: [Compatibility](https://powershell-universal-components.eize.dev/compatibility/).

**Documentation: [powershell-universal-components.eize.dev](https://powershell-universal-components.eize.dev/survey/)** -
fields, dependent lists, events, themes and the parameter reference.

## Install

```powershell
Install-PSResource -Name PowerShellUniversal.Component.Survey
```

Without the Gallery, copy the built module folder into `Modules/PowerShellUniversal.Component.Survey/<version>/`
of your PSU repository. Then use `New-UDSurvey` in any app. To update, see
[Update](https://powershell-universal-components.eize.dev/getting-started/#update).

## Security notes

`$EventData` comes from the browser: check in `-OnFinish`, and in every list script, what has to be true.
The browser gets of `-Context` only what the form uses. HTML in a definition is shown without scripts,
forms and styles. A definition loads lists and images only from the PSU server and from the addresses in
`-AllowedUrl`; a picture of such an address may be redirected by its server.

Take definitions only from people you trust: one can read `-Context` and send GET requests to the PSU server as the
reader. See [What a definition may do](https://powershell-universal-components.eize.dev/survey/schema/#what-a-definition-may-do).

## License

MIT. Includes SurveyJS Form Library (MIT), DOMPurify (Apache-2.0 or MPL-2.0) and PSU's universal-dashboard
helper (ISC); their licence texts are in `THIRD-PARTY-NOTICES.txt` of the built module.
