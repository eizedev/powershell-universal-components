# PowerShellUniversal.Component.Tour.Demo

The showcase app of [PowerShellUniversal.Component.Tour](https://powershell-universal-components.eize.dev/tour/)
as a module: install it and an app needs one line.

```powershell
Install-PSResource -Name PowerShellUniversal.Component.Tour.Demo   # installs the tour module too
```

To update, see [Update](https://powershell-universal-components.eize.dev/getting-started/#update).

In the PowerShell Gallery: [PowerShellUniversal.Component.Tour.Demo](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Tour.Demo).

App content (admin console > Apps > create, or a script):

```powershell
New-UDTourShowcase
```

Three pages: a list of machines with a welcome tour and hints, an order form the reader fills in step by
step, and each building block alone. A checklist stands on every page. All data is invented. An order goes
nowhere, and the app has no sign-in. What a reader has seen stays in their browser.

The app starts in [Apps/Showcase.ps1](Apps/Showcase.ps1). The tours and the checklist are in
[Apps/Guide.ps1](Apps/Guide.ps1), and each page has a file of its own.

Documentation: [Showcase app](https://powershell-universal-components.eize.dev/tour/demo/).
