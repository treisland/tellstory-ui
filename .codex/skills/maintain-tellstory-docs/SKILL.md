---
name: maintain-tellstory-docs
description: Keep TellStory UI documentation and notes current. Use when asked to update docs, audit stale documentation, synchronize docs with code changes, maintain MkDocs pages, update README guidance, or capture related product/design/roadmap/context notes in the repo-linked Obsidian notebook.
---

# Maintain TellStory Docs

## Overview

Use this skill to keep the tracked TellStory documentation and the local Obsidian notebook aligned with the current application, deployment workflow, and product direction.

Read [documentation-map.md](references/documentation-map.md) when choosing which docs or notebook areas to update.

## Workflow

1. Identify the change or topic that needs documentation.
2. Inspect the relevant source files, docs, examples, deploy scripts, tests, and existing notes before editing.
3. Decide the destination:
   - Public user/developer docs: `README.md` or `docs-site/docs`.
   - Private/local planning notes: `notes` symlink, which targets `/mnt/obsidian-vault/10 Projects/Products/TellStory UI`.
   - Both, when a product change needs user-facing docs and internal context.
4. Update the smallest complete set of pages or notes.
5. Preserve existing docs tone: concise, practical, creator-facing, and task-oriented.
6. Validate tracked docs with the appropriate checks.
7. Summarize what changed, which facts were verified from source, and what remains intentionally undocumented.

## Public Docs Rules

- Keep public docs accurate to the repo implementation; do not document planned behavior as shipped behavior.
- Update `docs-site/mkdocs.yml` nav when adding, moving, or deleting MkDocs pages.
- Prefer concrete workflows, examples, tags, commands, and UI names over abstract marketing copy.
- Include warnings or limitations when a feature has known setup requirements, local-only behavior, BYOK requirements, or export constraints.
- Do not reference private Obsidian notes from public docs.

## Obsidian Notebook Rules

- Use `notes` from the repo root when available; it points to `/mnt/obsidian-vault/10 Projects/Products/TellStory UI`.
- Treat Obsidian notes as local, untracked project memory. It is okay to edit them for this skill, but do not add the symlink target to Git.
- Capture product rationale, roadmap implications, design observations, tutorial/content ideas, and architecture context that should not necessarily become public docs yet.
- Do not edit `.obsidian/` workspace/config files unless the user explicitly asks.

## Validation

- For MkDocs changes, run `cd docs-site && ../.venv/bin/mkdocs build --strict` when `.venv/bin/mkdocs` exists.
- If MkDocs is missing and docs validation matters, create/install the venv with `python3 -m venv .venv` and `.venv/bin/pip install -r docs-site/requirements.txt`.
- For README-only or Obsidian-only updates, validate links and paths by inspection unless the change also affects MkDocs.
- After editing, run `git status --short` and confirm Obsidian note changes are not tracked through the ignored `notes` symlink.
