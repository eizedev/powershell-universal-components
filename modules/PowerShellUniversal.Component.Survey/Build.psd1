# Files the built module carries besides its code, bundle and texts:
# destination below the built module = source below the repository (build/Build-Module.ps1).
@{
    Include = @{
        # the element types, keys and functions a definition may use (written by build/survey-definition-keys.js)
        'definition-keys.json' = 'modules/PowerShellUniversal.Component.Survey/definition-keys.json'
    }
}
