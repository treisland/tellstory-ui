# Writer Desk AI Pipeline Plan

## Summary

TellStory should replace generic AI loading spinners with a compact, animated "Writer Desk" pipeline for long-running creative work. The indicator borrows ShowFlow Studio's staged progress model, but uses TellStory-native language and a quieter writing-workbench style.

## V1 Implementation

- Add a reusable browser-side AI pipeline component with stage states: `pending`, `running`, `complete`, `warn`, and `fail`.
- Show the pipeline inside the AI panel for normal AI actions and inside the Story Wizard while generating outlines or full stories.
- Use writerly stages:
  - Gather Context
  - Sketch Plan
  - Draft Text
  - Check Ink
  - Prepare Result
- Keep progress honest: stages advance at known code boundaries such as request start, first streamed text, post-processing, validation, and completion.
- Display concise summaries after completion, such as scenes created, tokens used, or warnings.

## Product Behavior

- The user should always know what the assistant is doing now.
- The active stage should animate, completed stages should settle, and failures should remain visible.
- The indicator should not block writing, hide the streamed response, or replace diff/review workflows.
- For non-Ink text tasks, the "Check Ink" stage becomes a result review/check stage.

## Implementation Notes

- Implement as a small client-side module, not a server/WebSocket pipeline.
- Keep the public API minimal: begin, set step, complete, fail, reset.
- Avoid changing provider adapters or prompt behavior.
- Preserve the existing chat streaming and Story Wizard flow.

## Test Plan

- Syntax, HTML validation, unit tests, and Playwright app smoke.
- Manual/browser smoke:
  - Run an AI chat/action and confirm the AI panel pipeline advances.
  - Generate a Story Wizard outline and confirm the wizard pipeline advances.
  - Generate a full story and confirm completion summary includes scene count.
  - Trigger/provider error and confirm the failed stage remains visible.
