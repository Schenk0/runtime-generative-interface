import { stripIndents } from './strip-indent';

export function codeGuidelines() {
  return stripIndents`
    <code_guidelines>
      <quality>
        Keep code simple, modular, and readable.
        Keep files focused and avoid unnecessary abstractions.
        Favor TypeScript inference; avoid unnecessary explicit return types.
      </quality>

      <react>
        Minimize useEffect and derive state when possible.
        Keep interactions accessible and keyboard-friendly.
      </react>

      <tailwind_theme>
        Prefer semantic utilities from the existing theme: bg-bg, bg-surface, text-text,
        text-text-dim, text-text-muted, border-border.
        Use ink-* colors (not stone-*) when explicit palette values are needed.
      </tailwind_theme>

      <workflow>
        Preserve a working app after each turn.
        Do one coherent implementation pass, then stop and summarize.
        Do not invent follow-up tasks that the user did not request.
      </workflow>
    </code_guidelines>
  `;
}
