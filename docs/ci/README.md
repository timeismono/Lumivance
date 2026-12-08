# CI note

GitHub OAuth token used by `gh` lacked the `workflow` scope, so Actions YAML
cannot be pushed under `.github/workflows` until you run:

`powershell
gh auth refresh -h github.com -s workflow
`

Then copy `docs/ci/github-actions-ci.yml` to `.github/workflows/ci.yml` and push.
