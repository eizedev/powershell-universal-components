---
title: The pivot module signs user tokens with its own Ed25519 code
description: New-UDPivotUserToken signs with Ed25519 in C# the repository owns (a port of TweetNaCl), compiled at runtime, instead of BouncyCastle or another library; -Scope is required and the tokens carry no audience and cannot be revoked.
status: accepted
date: 2026-11-29
---

# 0011 The pivot module signs user tokens with its own Ed25519 code

Sources: [#131](https://github.com/eizedev/powershell-universal-components/issues/131),
[#260](https://github.com/eizedev/powershell-universal-components/pull/260) (decided by the owner,
2026-11-29)

## Context and Problem Statement

`New-UDPivotUserToken` signs a short-lived token for the signed-in PSU user. pivotkit-server takes
only Ed25519 (`EdDSA`) from another issuer
([pivotkit's record 0014](https://pivotkit.eize.dev/decisions/0014-external-token-issuers/)).
.NET 10, the runtime of PSU 2026.3, has no Ed25519 API, and Windows offers no other route to it.

## Considered Options

- BouncyCastle as a bundled assembly.
- Own C#: a port of TweetNaCl (public domain) in `Private/Ed25519.cs`, compiled at runtime like the
  module's other C# files.
- pivotkit-server accepting ES256 from another issuer, which .NET signs on its own.

## Decision Outcome

Chosen option: own C#, matching `tweetnacl.c` release 20140427 function by function.

- BouncyCastle is about 5 MB of foreign binary code for the work of about 470 lines of C#. It adds
  advisories to track, and it can conflict when PSU loads another BouncyCastle version.
- The risk of a leaked key (PSU secrets, logs, backups) is the same with either signer, and larger
  than the risk of the signer.
- ES256 needs a pivotkit release. It stays an option for later.

What guards the signer:

- RFC 8032's test vectors, and a permanent test against Node's Ed25519 on 1000 random keys and
  messages.
- The function verifies every signature before it returns a token.

What the token is:

- No `aud` claim, and no revocation, as pivotkit's record 0014 decides for every issuer: a token
  works until it expires, on every server that trusts the key.
- The default lifetime is short: 5 minutes.
- `-Scope` is required, so a token never gets the issuer entry's widest scopes by default.

### Consequences

- Good: no binary dependency, and the module stays one PowerShell module with its C# sources.
- Bad: the repository maintains crypto code. Its timing on the JIT is not measured.
