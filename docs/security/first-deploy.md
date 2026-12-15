# First public deploy: security check

Written by the `security-check` skill. Status and Approved by change only from the owner's answer on the approval form.

Scope: the browser demo in `web-demo/`, built by Vercel from `main` and live at https://project-terra-demo.vercel.app since 2026-12-02 (deployed through Vercel's Git link, so `.ai-master.json` sets `"deploys": true`). It is static: no backend, no sign-in, no keys, no stored user data. The Electron app is not deployed publicly. The demo went live before this check existed; this record checks it after the fact.

- **Date:** 2026-12-15
- **Commit:** d59eb23 (main when checked)
- **Status:** Approved
- **Approved by:** https://claude.ai/artifact/Jfyh7bBSxmFL7cmSn1edK4
- **Form collection:** first-deploy-1

## Scans

| Scan | Result | Findings |
|---|---|---|
| Key patterns (files) | ok |  |
| Key patterns (history) | ok |  |
| npm audit | ok |  |
| gitleaks | not installed |  |
| osv-scanner | not installed |  |

`/security-review` (step 4): not run. The `claude` CLI in the cloud container isn't signed in ("Authentication error · Claude Code isn't signed in inside this container").
Pen test (step 5): not run. The demo has no sign-in and no backend.

Checked with no finding: SEC-1 (scans clean), SEC-2 to SEC-5 (no database, routes or sign-in), SEC-7 (npm audit ok), SEC-9 (no model calls). `innerHTML` in `web-demo/src/dm.ts` and `calibrate.ts` writes only the demo's own fixed strings and names; there is no text input. Both `message` listeners check `e.origin !== location.origin` (`web-demo/src/dm.ts:226`, `web-demo/src/player.ts:69`).

## Findings

### F1 No Content-Security-Policy on the demo (SEC-6, SEC-8)

- **Severity:** low
- **Evidence:** `web-demo/vercel.json:3` "\"headers\": [{ \"source\": \"/(.*)\", \"headers\": [{ \"key\": \"X-Content-Type-Options\", \"value\": \"nosniff\" }] }]"
- **Reproduction:** none: the check never sends requests to a host that is not local, and no user text reaches the page, so there is nothing to inject. It does not block.
- **Fix or Accepted:** Accepted: Morgan answered Disagree to the proposed fix on 2026-12-15 (no comment), so no CSP header is added. The proposal was: add a `Content-Security-Policy` header (`default-src 'self'`, plus `img-src 'self' blob: data:` and `style-src 'self' 'unsafe-inline'` for the inline styles) in its own PR, checked on the live demo after the merge.

### F2 Data sources not recorded in DATA-SOURCES.md (SEC-10)

- **Severity:** low
- **Evidence:** `web-demo/README.md:26` "## Sources and licences"
- **Reproduction:** on main at d59eb23, `ls docs/DATA-SOURCES.md` gave "No such file or directory".
- **Fix or Accepted:** fixed in this PR: `docs/DATA-SOURCES.md` lists SRD 5.2, game-icons.net and Morgan's books.
