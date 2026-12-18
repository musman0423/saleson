# Spawning a new Studio B ops repo

Step-by-step for creating a new operations repo from this template — for a new functional area (sales, eng, CS, finance) or a new brand variant (bolt-marketing-ops, heritage-marketing-ops).

## Prerequisites

- You're a `studio-b-ai` GitHub org member with repo-create permissions
- `gh` CLI authenticated (`gh auth status`)
- Slack workspace `studiob-ai` admin or known bot identity
- HubSpot portal `49070660` access (or your tenant's portal)
- Familiarity with the [marketing-ops](https://github.com/studio-b-ai/marketing-ops) prototype

## 1. Decide the surface inventory

Before creating the repo, decide:

- **Repo name** — `<role>-<scope>-ops` (e.g. `bolt-marketing-ops`, `cs-ops`, `eng-ops`)
- **Slack channel** — what's the daily-driver channel? Does it exist? Create it if not.
- **Slack canvas** — will this repo own a glanceable canvas? Create it via Slack `/canvas` slash-command, capture the `F-…` ID.
- **HubSpot pipeline** — does the function have its own pipeline (deals, tickets, custom objects)? If yes, which? If no, this repo only manages Slack canvas (skip HubSpot config).
- **HubSpot properties** — what custom properties does this function read/write?
- **HubSpot workflows** — which workflows does this function own?

Write down the IDs. You'll paste them into config files.

## 2. Create the repo from template

```bash
gh repo create studio-b-ai/<repo-name> \
  --template studio-b-ai/ops-template \
  --public \
  --description "Studio B <function> operations for <brand>"

cd <repo-name>
git pull
```

## 3. Rename + fill config files

```bash
mv ops.yaml.example ops.yaml
mv infra/hubspot.yaml.example infra/hubspot.yaml
```

Edit `ops.yaml`:
- `repo.name` / `function` / `brand` / `description`
- `slack.channel_id` (C-prefixed)
- `slack.channel_name` (no `#`)
- `slack.canvas_id` (F-prefixed)
- `slack.canvas_title`
- `hubspot.drift_report_channel` (same as channel_id usually)
- `notifications.channel` (same)

Edit `infra/hubspot.yaml`:
- `pipelines.deals[]` — codify your pipeline. Probe live via:
  ```bash
  curl -H "Authorization: Bearer $TOKEN" \
    https://api.hubapi.com/crm/v3/pipelines/deals/<PIPELINE_ID> \
    | python3 -m json.tool
  ```
- `properties.contacts[]` + `properties.deals[]` — custom properties this repo manages
- `workflows[]` — name + enabled + description for each workflow this repo touches

Tip: copy from [`marketing-ops/infra/hubspot.yaml`](https://github.com/studio-b-ai/marketing-ops/blob/main/infra/hubspot.yaml) and adapt.

## 4. Create the canvas (if not already)

In the Slack channel, type the `/canvas` slash command, get the `F-…` ID from the URL, and paste it into `ops.yaml` as `canvas_id`.

## 5. Add canvas-source file

Create `docs/canvas/at-a-glance.md` (or whatever name you reference in `ops.yaml.slack.canvas_source[].path`).

This is the markdown that gets pushed to the canvas on every sync. Keep it punchy — canvas readers skim, not read.

Pattern reference: [`marketing-ops/docs/canvas/lp-funnel-canvas.md`](https://github.com/studio-b-ai/marketing-ops/blob/main/docs/canvas/lp-funnel-canvas.md).

## 6. Set GitHub repo secrets

At `https://github.com/studio-b-ai/<repo-name>/settings/secrets/actions`:

| Secret | Value | Source |
|--------|-------|--------|
| `HUBSPOT_ACCESS_TOKEN` | `pat-na1-…` | HubSpot Private App with `crm.schemas.*.read` + `automation` scopes |

These are the same values used by `marketing-ops` and any future ops repo. Store at org level if you want to share across repos (Settings → Secrets → Organization).

## 7. Add your content

Fill in the directory structure:

```
role-definitions/
  <role>.md                    JD, KPIs owned, decision rights
playbooks/
  <workflow>.md                Operating manuals
templates/email/
  T-01-*.md                    Email templates with HubSpot tokens
kpis/
  weekly-dashboard.md          Weekly KPI post format
compliance/
  *.md                         Regulatory + policy docs
materials-inventory/
  *.md                         Spec docs for sales materials
backlog.md                     What's not yet built
README.md                      Repo intro
```

Reference: [`studio-b-ai/marketing-ops`](https://github.com/studio-b-ai/marketing-ops) for shape + content depth.

## 8. Initial push

```bash
git add -A
git commit -m "feat: initial scaffold"
git push origin main
```

Watch the GitHub Actions run at `https://github.com/studio-b-ai/<repo-name>/actions`. Should see:
- `Sync mirrors` workflow runs
- `Sync Slack canvas` step succeeds → canvas updated
- `Reconcile HubSpot` step succeeds (clean) or reports drift

If failure: check the error; usually missing scope or wrong ID. See `Failure modes` below.

## 9. Verify end-to-end

- Open Slack channel → check pinned canvas → confirm content matches `docs/canvas/*.md`
- Open HubSpot → verify pipeline, properties, workflows match `infra/hubspot.yaml`
- Wait for next Monday's drift-check → confirm `:white_check_mark: No drift detected` posts

## 10. Document the spawn

Add the new repo to the "Functional ops repos to spawn" section of [`studio-b-ai/ops-template/README.md`](../README.md) so future spawners know this exists.

## Failure modes

| Symptom | Cause | Fix |
|---------|-------|-----|
| `missing_scope` on canvas push | `studio_b_admin` lacks `canvases:write` | Slack API → app → OAuth & Permissions → add scope → reinstall → refresh secret |
| HubSpot 401 | Token wrong scopes or expired | Regenerate Private App token, refresh secret |
| HubSpot 404 on pipeline ID | Wrong ID in `infra/hubspot.yaml` | Re-probe live, update file |
| Canvas not updating but workflow says success | Stale Slack client cache | Wait 30s, refresh Slack web/desktop |
| Drift-check posts every Monday for same item | Hand-edit in HubSpot UI persists | Either revert in UI, or PR `infra/hubspot.yaml` to match |
| Workflow not triggered on push | File path filter excludes the change | Edit `.github/workflows/sync.yml` paths block |

## Decommissioning a repo

If a function is retired:

1. Set `ops.yaml.notifications.on_sync_failure: false` to stop noise
2. Disable the GitHub Actions schedule (set drift-check `on:` to `workflow_dispatch:` only)
3. Archive the GitHub repo (Settings → Archive this repository)
4. Slack canvas + HubSpot artifacts remain (they're external state); manually clean up if needed
