import { GoogleGenAI, Type } from '@google/genai';
import type { Content, FunctionCall, FunctionDeclaration, Part, Schema } from '@google/genai';
import type { WebContainer } from '@webcontainer/api';
import type { AgentEvent, ChatMessage, ChatPart } from './types';
import { findTool, toolSchemas, type ToolSchema } from './tools';
import { SYSTEM_PROMPT } from './prompt/index';

const MAX_STEPS = 25;
const MODEL_ALIASES: Record<string, string> = {
  'gemini-3-flash': 'gemini-3-flash-preview',
  'gemini-2.5-flash': 'gemini-3-flash-preview',
  'gemini-2.5-pro': 'gemini-3.1-pro-preview',
};

export interface RunArgs {
  webcontainer: WebContainer;
  apiKey: string;
  model: string;
  history: ChatMessage[];
  signal?: AbortSignal;
}

/**
 * Run one agent turn — keep calling the model until it stops requesting tools.
 *
 * The history includes the new user message at the end; we never re-feed
 * previous turns' tool calls because the agent can re-read files at any time.
 * Within a single turn the loop carries the full back-and-forth (model parts +
 * function responses) so the model has context for follow-up tool calls.
 */
export async function* runAgentTurn(args: RunArgs): AsyncGenerator<AgentEvent> {
  const { webcontainer, apiKey, model, history, signal } = args;
  const requestModel = normalizeModel(model);

  let ai: GoogleGenAI;
  try {
    ai = new GoogleGenAI({ apiKey });
  } catch (e) {
    yield { type: 'error', message: errMsg(e) };
    return;
  }

  const functionDeclarations: FunctionDeclaration[] = toolSchemas.map((schema) => ({
    name: schema.name,
    description: schema.description,
    parameters: schemaToGemini(schema.parameters),
  }));

  const contents: Content[] = chatHistoryToContents(history);
  let toolCallCounter = 0;
  let lastToolResponseDebug: string | null = null;

  for (let step = 0; step < MAX_STEPS; step++) {
    if (signal?.aborted) return;

    let stream: AsyncGenerator<unknown>;
    try {
      stream = await ai.models.generateContentStream({
        model: requestModel,
        contents,
        config: {
          systemInstruction: SYSTEM_PROMPT,
          tools: [{ functionDeclarations }],
        },
      });
    } catch (e) {
      const baseMessage = errMsg(e);
      const debugSuffix =
        lastToolResponseDebug && baseMessage.includes('exception parsing response')
          ? `\n\n[debug] model=${requestModel}\n[debug] tool-response=${lastToolResponseDebug}`
          : '';
      yield { type: 'error', message: `${baseMessage}${debugSuffix}` };
      return;
    }

    const accumulated: Part[] = [];

    try {
      for await (const chunk of stream as AsyncIterable<{
        candidates?: Array<{ content?: { parts?: Part[] } }>;
      }>) {
        if (signal?.aborted) return;
        const parts = chunk.candidates?.[0]?.content?.parts ?? [];
        for (const p of parts) {
          if (typeof p.text === 'string') {
            const last = accumulated[accumulated.length - 1];
            if (last && typeof last.text === 'string') last.text += p.text;
            else accumulated.push({ text: p.text });
            yield { type: 'text_delta', text: p.text };
          } else if (p.functionCall) {
            accumulated.push({ functionCall: p.functionCall });
          }
        }
      }
    } catch (e) {
      yield { type: 'error', message: errMsg(e) };
      return;
    }

    const fcParts = accumulated.filter((p) => p.functionCall);
    if (fcParts.length === 0) {
      yield { type: 'done' };
      return;
    }

    const modelFunctionParts: Part[] = fcParts.map((part) => ({
      functionCall: part.functionCall,
    }));
    contents.push({ role: 'model', parts: modelFunctionParts });

    const responseParts: Part[] = [];
    for (const p of fcParts) {
      if (signal?.aborted) return;
      const fc: FunctionCall = p.functionCall!;
      const protocolId = typeof fc.id === 'string' && fc.id.length > 0 ? fc.id : undefined;
      const id = protocolId ?? `call-${toolCallCounter++}`;
      const name = fc.name ?? 'unknown';
      const fcArgs = (fc.args ?? {}) as Record<string, unknown>;
      yield { type: 'tool_call_started', id, name, args: fcArgs };

      const tool = findTool(name);
      if (!tool) {
        const error = `Unknown tool: ${name}`;
        yield { type: 'tool_call_failed', id, error };
        responseParts.push({
          functionResponse: { id, name, response: { error } },
        });
        continue;
      }

      try {
        const result = await tool.execute(webcontainer, fcArgs);
        yield { type: 'tool_call_completed', id, result };
        responseParts.push({
          functionResponse: { id, name, response: { output: result } },
        });
      } catch (e) {
        const error = errMsg(e);
        yield { type: 'tool_call_failed', id, error };
        responseParts.push({
          functionResponse: { id, name, response: { error } },
        });
      }
    }

    contents.push({ role: 'user', parts: responseParts });
    lastToolResponseDebug = JSON.stringify(
      responseParts.map((part) => {
        const fr = part.functionResponse;
        return {
          id: fr?.id ?? null,
          name: fr?.name ?? null,
          responseKeys: fr?.response ? Object.keys(fr.response) : [],
        };
      }),
    );
  }

  yield {
    type: 'error',
    message: `Stopped after ${MAX_STEPS} tool steps without a final answer.`,
  };
}

function normalizeModel(model: string) {
  return MODEL_ALIASES[model] ?? model;
}

function errMsg(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

// Translate our flat JSON-Schema-ish tool params into Gemini's Schema shape.
// Gemini's Schema uses an OpenAPI-style Type enum (Type.STRING, Type.OBJECT,
// ...). Our tool schemas use lowercase JSON-Schema-style strings — map them.
const TYPE_MAP: Record<string, Type> = {
  string: Type.STRING,
  number: Type.NUMBER,
  integer: Type.INTEGER,
  boolean: Type.BOOLEAN,
  array: Type.ARRAY,
  object: Type.OBJECT,
};

function schemaToGemini(s: ToolSchema['parameters']): Schema {
  const properties: Record<string, Schema> = {};
  for (const [k, v] of Object.entries(s.properties)) {
    properties[k] = {
      type: TYPE_MAP[v.type] ?? Type.STRING,
      description: v.description,
    };
  }
  return {
    type: Type.OBJECT,
    properties,
    required: s.required.length > 0 ? s.required : undefined,
  };
}

// We only re-feed prior text into the next turn — not the previous turn's
// tool calls. The agent can re-read any file it needs, so dropping the
// per-tool history keeps the prompt small without limiting capability.
function chatHistoryToContents(history: ChatMessage[]): Content[] {
  const out: Content[] = [];
  for (const m of history) {
    if (m.role === 'system') continue;
    const text = m.parts
      .filter((p): p is Extract<ChatPart, { kind: 'text' }> => p.kind === 'text')
      .map((p) => p.text)
      .join('')
      .trim();
    if (!text) continue;
    out.push({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text }],
    });
  }
  return out;
}
