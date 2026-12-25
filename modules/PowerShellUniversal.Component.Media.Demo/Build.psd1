# Files the built module carries from elsewhere in the repository, so each is defined once:
# destination below the built module = source below the repository (build/Build-Module.ps1).
# Running from the source tree, the app finds them at their source (Apps/Showcase.ps1).
@{
    Include = @{
        # the drawings and the film of the documentation site's examples
        'Media' = 'docs/assets/media'
    }
}
