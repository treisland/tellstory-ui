---
name: deploy-tellstory-lxc
description: Deploy and operate the TellStory UI static app and MkDocs documentation site on the project Proxmox LXC. Use when asked to publish, deploy, provision, redeploy, smoke test, troubleshoot, or roll back the TellStory UI app or docs site using this repo's deploy/ scripts and LXC/nginx workflow.
---

# Deploy TellStory LXC

## Overview

Use this skill to deploy TellStory UI and its docs site from this repository to the configured Proxmox LXC. Prefer the repo's existing deployment scripts over hand-written deployment commands.

For host defaults, command details, smoke tests, and rollback notes, read [deployment-reference.md](references/deployment-reference.md).

## Workflow

1. Confirm the requested target: app, docs, both, provisioning, smoke test, troubleshooting, or rollback.
2. Inspect `git status --short --branch` and avoid deploying unintended local changes unless the user explicitly wants the current worktree deployed.
3. For app changes, run the relevant local checks before deployment:
   - `npm run test` for normal app changes.
   - Add `npm run test:e2e` when playback, editor flows, graph behavior, or visual workflows changed.
4. For docs changes, ensure the MkDocs virtualenv exists and run a strict docs build:
   - If `.venv/bin/mkdocs` is missing, create/install it with `python3 -m venv .venv` and `.venv/bin/pip install -r docs-site/requirements.txt`.
   - `cd docs-site && ../.venv/bin/mkdocs build --strict`.
5. Deploy with the repo scripts:
   - App: `bash deploy/deploy-to-lxc.sh`.
   - Docs: `bash deploy/deploy-docs-to-lxc.sh`.
   - Both: deploy app first, then docs.
6. Run the smoke tests from the deploy script output and the reference file.
7. Report exactly what was deployed, what checks ran, smoke test results, and any follow-up needed for DNS, reverse proxy, Firebase, or TLS.

## Provisioning

Use provisioning only when the LXC or nginx web roots need setup or repair. Do not provision during a normal content deploy.

- App provision script: `deploy/provision-lxc.sh`.
- Docs provision script: `deploy/provision-docs-lxc.sh`.
- Run provisioning through Proxmox `pct push` and `pct exec` as documented in [deployment-reference.md](references/deployment-reference.md).

## Guardrails

- Treat deployment as a remote production mutation. Confirm ambiguous targets before running deploy scripts.
- Do not edit DNS, TLS certificates, nginx reverse-proxy config, Firebase domains, or inventory files unless the user asks for that specific operation.
- Do not bypass `deploy/deploy-to-lxc.sh` or `deploy/deploy-docs-to-lxc.sh` for routine deploys.
- Keep the app deploy allowlist intact unless the user is explicitly changing what should be served.
- If SSH, `pct`, nginx validation, MkDocs, or smoke tests fail, stop after collecting the relevant error and suggest the smallest next diagnostic step.
