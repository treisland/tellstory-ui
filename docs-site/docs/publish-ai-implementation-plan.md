# Publish AI Assistant Implementation Plan

## Goal

Add a practical AI layer to Publish Mode that helps adapt TellStory material into book prose without making destructive edits by default. The assistant should reuse TellStory's existing AI provider settings, stream draft proposals into a review area, and let the user explicitly insert, replace, copy, or use generated text.

## Product Shape

Publish AI lives inside the Publish workspace's Book Details panel. It is a focused writing assistant, not a general chatbot. The first version exposes five high-value actions:

- Adapt chapter from TellStory/source context into linear book prose.
- Rewrite selected manuscript text while preserving meaning.
- Expand the current chapter with richer prose.
- Review the full manuscript for Kindle-readiness issues.
- Generate a book description from metadata and manuscript context.

## Safety Model

AI never silently overwrites manuscript text. Every result appears as a proposal first. The user may:

- Replace selected text.
- Insert at the current cursor/end of chapter.
- Use a generated description as the Book Details description.
- Copy the proposal.

If no provider is configured, the panel should show a clear Settings-oriented error and leave the manuscript unchanged.

## Implementation Steps

1. Add `src/publish/publish-ai.js`.
   - Build action-specific prompts from Publish project metadata, current chapter, selected text, outline, and TellStory story overview when available.
   - Reuse `window.aiStore.getSettings()` and `window.aiProviders.stream()`.
   - Expose deterministic helpers for tests: action list, context summary, prompt builder, and proposal cleanup.

2. Extend Publish workspace API.
   - Expose current chapter and a refresh hook so Publish AI can update editor state after explicit apply actions.
   - Keep Publish manuscript storage independent from Graph/Ink data.

3. Add Publish AI UI.
   - Add action buttons, optional instructions, Run button, proposal textarea, and apply/copy controls in Book Details.
   - Use restrained writer-workbench styling and clear running/error states.

4. Add tests.
   - Prompt includes title, author, current chapter, selected text, outline, and action instruction.
   - Proposal cleanup strips fenced markdown wrappers.
   - Missing provider settings fail before streaming.

5. Validate and deploy.
   - Run `npm test`.
   - Deploy with `deploy/deploy-to-lxc.sh`.
   - Smoke-check live scripts and service health.

## Follow-Up Ideas

- Diff preview before applying AI changes.
- Chapter summaries and continuity memory.
- Merge/reimport guardrails between TellStory knots and Publish chapters.
- Style-guide profile for tense, POV, tone, audience, and prohibited phrases.
