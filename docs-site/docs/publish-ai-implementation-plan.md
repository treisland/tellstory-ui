# Publish AI Assistant Implementation Plan

## Goal

Add a practical AI layer to Publish Mode that helps adapt TellStory material into book prose without making destructive edits by default. The assistant should reuse TellStory's existing AI provider settings, stream draft proposals into a review area, and let the user explicitly insert, replace, copy, or use generated text.

## Product Shape

Publish AI uses the existing global TellStory AI chat instead of adding a second panel. When Publish Mode is active, the chat receives book metadata, current chapter markdown, selected manuscript text, publish view, and manuscript stats. The assistant should naturally shift from Ink/Graph help toward book-writing, prose editing, Kindle export, and publishing workflow guidance.

## Safety Model

The main AI chat should provide proposals and instructions. Manuscript changes still happen only through existing editor actions, copy/paste, or future explicit apply flows. No automatic manuscript replacement is part of this version.

## Implementation Steps

1. Add `src/publish/publish-ai.js`.
   - Build action-specific prompts from Publish project metadata, current chapter, selected text, outline, and TellStory story overview when available.
   - Reuse `window.aiStore.getSettings()` and `window.aiProviders.stream()`.
   - Expose deterministic helpers for tests: action list, context summary, prompt builder, and proposal cleanup.

2. Extend Publish workspace API.
   - Expose current chapter and a refresh hook so Publish AI can update editor state after explicit apply actions.
   - Keep Publish manuscript storage independent from Graph/Ink data.

3. Make the existing chat Publish-aware.
   - Add Publish manuscript context to `ai-context.js`.
   - Distinguish active Publish Mode in `ai-chat-router.js` system prompts.
   - Avoid a second AI surface inside Book Details.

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
