import { stripIndents } from './strip-indent';

export function context(apiContract: string) {
  return stripIndents`
    <context>
      <project>
        The user is editing a fictional B2B retention analytics dashboard called PulseBoard.
        The backend contract is fixed. Your role is to adapt the frontend to user requests.
      </project>

      <api_contract>
        ${apiContract}
      </api_contract>

      <editing_surface>
        You can only read and write files under app/.
        The backend at /server/ is intentionally inaccessible.
        app/App.tsx is the entry point and app/components/ contains UI modules.
        app/api-client.ts and app/api-types.ts are generated and read-only.
        app/styles.css is the CSS file for the dashboard.
      </editing_surface>

      <stack>
        Frontend stack: React 18 + Vite + TypeScript + Tailwind CSS v4.
        Prefer inline Tailwind utility classes over new CSS rules.
      </stack>
    </context>
  `;
}
