function Invoke-UDPivotTokenBlock {
    <#
    .SYNOPSIS
        Runs the script block of New-UDPivotReport -Token where New-UDPivotReport was called, and returns
        the token it gives.
    .DESCRIPTION
        PSU hands a script block written on a page to a New-UDDynamic as the same object, still tied to
        the runspace that ran the page. Run as it is from another runspace, it saw that runspace's
        variables: on PSU 2026.2.5, under load, it signed tokens for another signed-in user (the
        measurement is in the pull request that closed #279). So the block is created anew from its text in the caller's session state, as if it
        were written where New-UDPivotReport is called: $User, $Secret: and the dynamic's variables
        are the reader's own. A closure's captured variables (GetNewClosure) and a module's private
        commands, for a block written in a module, do not come along.
        An error the block throws reaches the caller as it is (New-UDPivotReport tells the reader
        that the report is not set up for one of New-UDPivotUserToken's). A block that returns no
        token is PivotTokenRefused, as an empty -Token is (the reader is asked to sign in); one that
        returns several values is the app's mistake, a plain error.
    .PARAMETER Block
        The script block.
    .PARAMETER SessionState
        The session state of New-UDPivotReport's caller ($PSCmdlet.SessionState).
    .EXAMPLE
        $token = Invoke-UDPivotTokenBlock -Block $Bound['Token'] -SessionState $Cmdlet.SessionState
    .OUTPUTS
        The block's one value: a string or SecureString for a token.
    #>
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)][scriptblock]$Block,
        [Parameter(Mandatory)][System.Management.Automation.SessionState]$SessionState
    )
    $out = try { $SessionState.InvokeCommand.InvokeScript($SessionState, $Block.Ast.GetScriptBlock(), @()) }
    catch [System.Management.Automation.MethodInvocationException] {
        # InvokeScript wraps the block's error in its own; the caller gets the block's
        Remove-UDPivotErrorRecord -ErrorRecord $_
        $inner = $_.Exception.InnerException
        if ($inner -is [System.Management.Automation.IContainsErrorRecord]) { throw $inner.ErrorRecord }
        if ($inner) { throw $inner }
        throw
    }
    # InvokeScript wraps each value in a PSObject; the token goes on as it is
    $values = @(foreach ($o in $out) { if ($null -ne $o) { $o.psobject.BaseObject } })
    if ($values.Count -gt 1) { throw ('-Token: the script block returned {0} values; it must return one token, as New-UDPivotUserToken does.' -f $values.Count) }
    if (-not $values.Count -or (Test-UDPivotTokenEmpty -Token $values[0])) { throw (New-UDPivotError -Id PivotTokenRefused -Category AuthenticationError -Message '-Token: the script block returned no token, so nothing was sent. Return the token of New-UDPivotUserToken, or $AccessToken of an app with sign-in.') }
    $values[0]
}
