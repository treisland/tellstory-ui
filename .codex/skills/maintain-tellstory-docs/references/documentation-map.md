# TellStory Documentation Map

## Tracked Public Docs

- `README.md`: broad product overview, quick start, feature summary, tag reference, examples.
- `docs-site/docs/index.md`: docs home and high-level entry points.
- `docs-site/docs/getting-started/`: first-run workflow and interface overview.
- `docs-site/docs/writing/`: Ink concepts, knots, choices, chapters, characters, conditions, patterns.
- `docs-site/docs/designer/`: scene designer, widgets, zones, styles, design ideas, director, presentation roadmap/schema.
- `docs-site/docs/playback/`: story mode and game mode.
- `docs-site/docs/export/`: export formats, HTML game export, embedding.
- `docs-site/docs/assets/`: importing assets and cloud sync.
- `docs-site/docs/ai/`: AI setup and commands.
- `docs-site/docs/license.md`: license and credits.
- `docs-site/mkdocs.yml`: navigation, theme, extensions, plugins.

## Local Obsidian Notebook

Use `notes` from the repo root; it points to `/mnt/obsidian-vault/10 Projects/Products/TellStory UI`.

- `00 Dashboard.md`: central index and open threads.
- `product/`: positioning, audience, differentiators.
- `roadmap/`: roadmap ideas and prioritization notes.
- `design/`: UI/UX observations and polish ideas.
- `architecture/`: system concepts and technical decisions.
- `user-research/`: creator personas and user observations.
- `content/youtube-series/`: YouTube series planning, episodes, templates, publishing notes.

Avoid changing `notes/.obsidian/` unless asked.

## Routing Guide

- New or changed user workflow: update `docs-site/docs/getting-started` or the relevant feature section.
- Ink syntax, graph, variables, story structure: update `docs-site/docs/writing`.
- Scene canvas, widgets, zones, assets in scenes, animation: update `docs-site/docs/designer`.
- Preview or gameplay behavior: update `docs-site/docs/playback`.
- Export behavior, file formats, embed flow: update `docs-site/docs/export`.
- Asset import, storage, cloud sync: update `docs-site/docs/assets`.
- AI setup, commands, prompt behavior, provider changes: update `docs-site/docs/ai`.
- Deployment or infrastructure knowledge: update `deploy/proxmox-lxc.md` or the deployment skill, then capture rationale in `notes/architecture` if useful.
- Product strategy, future ideas, content ideas, demo plans: update Obsidian only unless the content is ready to become public docs.

## Fact Sources To Inspect

- `src/editor/` for editor, graph, preview, export, characters, conditions.
- `src/designer/` for designer canvas, assets, scene generation, director, playback.
- `src/ai/` and `prompts/commands/` for AI behavior and command wording.
- `src/core/` for parser, validator, workspace, asset store.
- `src/firebase/` and `worker/` for cloud sync and asset storage.
- `deploy/` for LXC deployment behavior.
- `examples/` for canonical story examples.
- `tests/` for expected behavior.

## Style Rules

- Write to creators: writers, game developers, narrative designers, educators.
- Prefer short sections, tables, examples, and command snippets.
- Use exact UI labels and file names after verifying them.
- Avoid documenting implementation details unless they help users complete a task.
- Mark roadmap or draft material clearly when it is not shipped behavior.
- Keep Obsidian notes more exploratory than public docs, but still source-linked and dated when helpful.
