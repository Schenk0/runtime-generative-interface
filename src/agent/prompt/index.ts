import { renderApiContract } from '../../api-spec/contract';
import { codeGuidelines } from './code-guidelines';
import { context } from './context';
import { modelWorkflow } from './model-workflow';
import { stripIndents } from './strip-indent';
import { GENERAL_SYSTEM_PROMPT_PRELUDE, ROLE_SYSTEM_PROMPT } from './system';
import { tooling } from './tooling';

function createSystemPrompt() {
  return stripIndents`
    ${ROLE_SYSTEM_PROMPT}

    ${GENERAL_SYSTEM_PROMPT_PRELUDE}
    ${context(renderApiContract())}
    ${tooling()}
    ${codeGuidelines()}
    ${modelWorkflow()}
  `;
}

export const SYSTEM_PROMPT = createSystemPrompt();
