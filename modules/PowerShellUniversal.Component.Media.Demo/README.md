# PowerShellUniversal.Component.Media.Demo

The showcase app of [PowerShellUniversal.Component.Media](https://powershell-universal-components.eize.dev/media/)
as a module: install it and an app needs one line.

```powershell
Install-PSResource -Name PowerShellUniversal.Component.Media.Demo   # installs the media module too
```

App content (admin console > Apps > create, or a script):

```powershell
New-UDMediaShowcase
```

Seven pages: a start page, key figures that change while you watch, carousels, the module together with PSU's own components, a
gallery in four layouts, two pictures to compare, and a video with subtitles. The figures are invented. The drawings
and the film come with the module, so the app loads nothing from the internet. It writes nothing to disk and has no
sign-in.

The source of the app is [Apps/Showcase.ps1](Apps/Showcase.ps1); copy parts of it into your own apps.

Documentation: [Showcase app](https://powershell-universal-components.eize.dev/media/demo/).
