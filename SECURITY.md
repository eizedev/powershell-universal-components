# Security policy

## Scope

The PowerShell modules and JavaScript bundles in this repository, the demo modules included.

The modules treat as untrusted: the data, what comes back from the browser (views and `$EventData`),
view files, a reader's own files, a survey definition's content and request headers. The full list, what runs where and which
requests the modules make: [Security](https://powershell-universal-components.eize.dev/security/).

Report a way to:

- run script in the browser, or PowerShell on the server, from any untrusted input
- make a template store read or write outside its folder
- make an exported or downloaded file (CSV, XLSX, HTML report, SVG) dangerous to open
- leak a request, header or token into an error, `$Error`, a log line or an event
- make a module fetch an address from the data, a view or a request header (the server fetches only
  addresses the app author gives, such as `-Uri` or `-Schema`)
- make a survey definition run script, or load from an address that is neither the PSU server nor below
  an address in `-AllowedUrl`
- make a media component run a script address, or load a picture, a video or subtitles from outside its `-AllowedUrl`
- make a Gantt chart show data as markup or run a script address
- slow down or stop the PSU server, or freeze a reader's browser, with untrusted input, far beyond what
  the amount of data explains

Not a vulnerability, by design and documented on the pages of each module:

- everything in `-Data` reaches the browser; the app removes what a reader must not see first
- configuration such as `-Options`, themes, `-ChartOptions` or a `-Schema` address comes from the app
  author, and the modules trust it
- a picture, a video or subtitles of the PSU server or a server in `-AllowedUrl` may be redirected by that server, and a
  video there may name other servers
- `Download` of a gallery saves a picture unchanged, also an SVG file with script in it
- a survey definition reads values of `-Context`, sends GET requests to the PSU server as the reader, and
  sends what it reads to an address in `-AllowedUrl`: apps take definitions from people they trust
- a Perspective column the app author formats as a link makes the URLs in it clickable

A vulnerability in a bundled library (for example Apache ECharts or pivotkit) belongs to that
project. Tell us too if a module ships an affected version.

## Reporting a vulnerability

Please report privately through GitHub's
[Report a vulnerability](https://github.com/eizedev/powershell-universal-components/security/advisories/new)
(Security tab, Advisories), not in a public issue. If you cannot use GitHub, email `oss@eize.dev`.

Include the module and version, the PowerShell Universal version, steps to reproduce and what you
expected.

## Supported versions

The latest released version of each module.
