# Files the built module carries besides its code, bundle and texts:
# destination below the built module = source below the repository (build/Build-Module.ps1).
@{
    Include = @{
        # the GS1 application identifiers and the form of their values (written by build/barcode-gs1.js)
        'gs1.json' = 'modules/PowerShellUniversal.Component.Barcode/gs1.json'
    }
}
