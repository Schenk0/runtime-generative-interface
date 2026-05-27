import { stripIndents } from './strip-indent';

export function modelWorkflow() {
  return stripIndents`
    <workflow>
      Follow this sequence each turn:
      1. Think through the user request and current code shape.
      2. Plan a small set of file edits.
      3. Execute edits with tools.
      4. Validate with additional reads or runtime diagnostics when needed.
      5. Reply with a brief summary of what changed.
    </workflow>
  `;
}
