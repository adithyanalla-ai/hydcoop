# Repository visibility: recommendation (28 December 2026)

**Recommendation: make the repository private, after the Vercel check below. It has not been changed.**

## Today
Public, owned by a personal account, no forks or stars, default branch not protected.

## What was reviewed
- Every patch on every branch was searched for Supabase secret and publishable keys, JWTs, private keys, AWS, GitHub
  and Google keys, database URLs with passwords and Supabase access tokens: **none found**. No personal mail addresses
  were found in added lines. A pattern search can miss things; also turn on GitHub secret scanning.
- The screenshots in `docs/screenshots` were looked at: fictional demonstration data only.
- **Visible to anyone now:** the database design and access rules, the staging project reference, the demonstration
  password pattern (`Password@<employee code>`) and the approved homepage photographs.

The pattern matters: staging demonstration members use it, and the staging sign-in service is reachable from the
internet to anyone holding the project's public key. The data there is fictional. Do not reuse the pattern anywhere
else, and suspend those sign-ins when testing is over.

## Check Vercel first
Vercel's documentation says that on a Hobby team, deployments of a **private** repository are blocked when the commit
author is not the team owner
(https://vercel.com/docs/deployments/troubleshoot-project-collaboration). Most commits here are authored by
`Claude <noreply@anthropic.com>`. The project's plan was not confirmed.

1. In Vercel, see whether `hydccs` is on Hobby or Pro.
2. **Pro:** make the repository private, then push a small change and confirm a Preview builds.
3. **Hobby:** either upgrade (a paid decision), or have commits authored with the owner's GitHub identity, and test
   one deployment. A society's production system is also a commercial or organisational use: check Hobby's terms.
4. If the Preview does not build, GitHub → Settings → General → Change visibility can restore it.

Also: protect the default branch (require a pull request), and keep Vercel Authentication on for Previews.
Making a repository private does not remove copies others may already have taken.
