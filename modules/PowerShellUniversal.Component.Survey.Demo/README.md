# PowerShellUniversal.Component.Survey.Demo

The showcase app of [PowerShellUniversal.Component.Survey](https://powershell-universal-components.eize.dev/survey/)
as a module: install it and an app needs one line.

```powershell
Install-PSResource -Name PowerShellUniversal.Component.Survey.Demo   # installs the survey module too
```

To update, see [Update](https://powershell-universal-components.eize.dev/getting-started/#update).

In the PowerShell Gallery: [PowerShellUniversal.Component.Survey.Demo](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Survey.Demo).

App content (admin console > Apps > create, or a script):

```powershell
New-UDSurveyShowcase
```

Four pages: a server request (steps and lists that follow the answers, repeating disks, a review and
a draft that survives a reload), an order of several servers with an entry for each, a form whose fields
are the rows of a CSV file, and a form from a SurveyJS definition in a JSON file. All data is invented. The draft stays in the server's memory for
the reader's session; the app writes nothing to disk, sends nothing and has no sign-in.

The app starts in [Apps/Showcase.ps1](Apps/Showcase.ps1). Each page has a file of its own, and one with its
data and checks. All pages share `Answers.ps1`: take it along when you copy parts into your own apps, and
`Server.Data.ps1` too for the order.

Documentation: [Showcase app](https://powershell-universal-components.eize.dev/survey/demo/).
