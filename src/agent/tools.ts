import type { WebContainer } from '@webcontainer/api';
import { getRuntimeDiagnostics, restartDevServer } from '../hooks/useWebContainer';

/**
 * Tool definitions exposed to the agent.
 *
 * The agent's filesystem view is sandboxed to the UI source under `app/`. The
 * mock backend at `server/` is invisible — list/read/write/delete all refuse
 * any path outside `app/`. Within `app/`, two generated files are frozen so
 * the agent cannot rewrite the API contract:
 *
 *   - `app/api-client.ts` — typed fetch client (codegen)
 *   - `app/api-types.ts`  — response/query type aliases (mirror of spec)
 *
 * This is what makes the contract real: even if the agent decided to "fix"
 * the backend, it physically cannot reach it.
 */

type ToolParamType = 'string' | 'number' | 'integer' | 'boolean' | 'array' | 'object';

export interface ToolSchema {
  name: string;
  description: string;
  parameters: {
    type: 'object';
    properties: Record<string, { type: ToolParamType; description: string }>;
    required: string[];
  };
}

export interface ToolDefinition {
  schema: ToolSchema;
  execute: (wc: WebContainer, args: Record<string, unknown>) => Promise<string>;
}

const FROZEN_PATHS = new Set(['app/api-client.ts', 'app/api-types.ts']);
const SKIP_RECURSIVE_DIRS = new Set(['node_modules', '.git', '.next', 'dist']);
const BINARY_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.ico',
  '.pdf',
  '.zip',
  '.gz',
  '.tar',
  '.woff',
  '.woff2',
  '.ttf',
  '.otf',
  '.mp4',
  '.mp3',
  '.webm',
  '.wav',
]);
const MAX_OUTPUT_CHARS = 24_000;
const DEFAULT_VIEW_LIMIT = 220;
const DEFAULT_LIST_LIMIT = 300;
const DEFAULT_GREP_LIMIT = 120;

function clipOutput(output: string) {
  if (output.length <= MAX_OUTPUT_CHARS) return output;
  return `${output.slice(0, MAX_OUTPUT_CHARS)}\n\n... output truncated (${output.length - MAX_OUTPUT_CHARS} chars omitted)`;
}

/**
 * Resolve and validate a path the agent supplied. Returns the normalised path
 * (no leading `./` or `/`, no `..`). Throws a helpful, agent-readable error
 * if the path leaves the editable surface.
 */
function ensureInApp(path: string) {
  const cleaned = String(path ?? '').replace(/\\/g, '/').trim();
  if (!cleaned) {
    throw new Error('Path is required. The agent works inside `app/`.');
  }
  const normalised = cleaned
    .replace(/^\.\//, '')
    .replace(/^\/+/, '')
    .replace(/\/+/g, '/')
    .replace(/\/$/, '');

  if (normalised.split('/').includes('..')) {
    throw new Error(`Path "${path}" contains "..". Stay inside app/.`);
  }
  if (normalised === 'app' || normalised.startsWith('app/')) {
    return normalised;
  }
  throw new Error(
    `Path "${path}" is outside the editable surface. The agent can only read or write files under app/. The backend at /server/ is not editable.`,
  );
}

function ensureWritable(normalisedPath: string) {
  if (FROZEN_PATHS.has(normalisedPath)) {
    throw new Error(
      `"${normalisedPath}" is generated from the outer-app's API spec and is read-only. ` +
        `The fixed backend contract lives there; if you need a new shape, the operator has to extend the spec. ` +
        `Use the existing endpoints via \`api.<name>()\` instead.`,
    );
  }
}

function asPathArg(raw: unknown, fallback = 'app') {
  if (typeof raw !== 'string' || raw.trim().length === 0) return ensureInApp(fallback);
  return ensureInApp(raw);
}

function asInteger(raw: unknown, fallback: number, min: number, max: number) {
  const n = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(n)));
}

function asBoolean(raw: unknown, fallback = false) {
  if (typeof raw === 'boolean') return raw;
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  return fallback;
}

function asStringArg(args: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = args[key];
    if (typeof value === 'string') return value;
  }
  return undefined;
}

function parseRegex(pattern: string, caseInsensitive: boolean) {
  const slashSyntax = pattern.match(/^\/([\s\S]+)\/([gimsuy]*)$/);
  if (slashSyntax) {
    const source = slashSyntax[1];
    let flags = slashSyntax[2] ?? '';
    if (caseInsensitive && !flags.includes('i')) flags += 'i';
    return new RegExp(source, flags);
  }
  return new RegExp(pattern, caseInsensitive ? 'i' : '');
}

function isBinaryPath(path: string) {
  const lower = path.toLowerCase();
  const lastDot = lower.lastIndexOf('.');
  if (lastDot < 0) return false;
  return BINARY_EXTENSIONS.has(lower.slice(lastDot));
}

function matchesGlob(path: string, glob: string | undefined) {
  if (!glob) return true;
  const trimmed = glob.trim();
  if (!trimmed) return true;
  const escaped = trimmed.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
  const rx = new RegExp(`^${escaped}$`);
  const fileName = path.split('/').pop() ?? path;
  return rx.test(fileName) || rx.test(path);
}

async function ensureParentDirectories(wc: WebContainer, filePath: string) {
  const segments = filePath.split('/');
  segments.pop();
  let current = '';
  for (const segment of segments) {
    current = current ? `${current}/${segment}` : segment;
    try {
      await wc.fs.mkdir(current);
    } catch {
      // Directory already exists or cannot be created; write will throw if invalid.
    }
  }
}

async function walkFiles(wc: WebContainer, root: string) {
  const files: string[] = [];

  async function walk(dir: string) {
    const entries = await wc.fs.readdir(dir, { withFileTypes: true });
    const sorted = [...entries].sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of sorted) {
      const entryPath = `${dir}/${entry.name}`;
      if (entry.isDirectory()) {
        if (SKIP_RECURSIVE_DIRS.has(entry.name)) continue;
        await walk(entryPath);
        continue;
      }
      files.push(entryPath);
    }
  }

  await walk(root);
  return files;
}

async function listDirectoryEntries(wc: WebContainer, root: string, recursive: boolean) {
  const output: string[] = [];

  async function walk(dir: string, basePrefix: string) {
    const entries = await wc.fs.readdir(dir, { withFileTypes: true });
    const sorted = [...entries].sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of sorted) {
      const relativeName = basePrefix ? `${basePrefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        output.push(`${relativeName}/`);
        if (recursive && !SKIP_RECURSIVE_DIRS.has(entry.name)) {
          await walk(`${dir}/${entry.name}`, relativeName);
        }
        continue;
      }
      output.push(relativeName);
    }
  }

  await walk(root, '');
  return output;
}

function renderPaged(title: string, items: string[], offset: number, limit: number) {
  const total = items.length;
  const start = Math.max(0, offset - 1);
  if (start >= total && total > 0) {
    throw new Error(`Offset ${offset} is out of range (${total} items available).`);
  }
  const end = Math.min(start + limit, total);
  const page = items.slice(start, end);
  const body = page.length > 0 ? page.join('\n') : '(empty)';
  const status =
    total === 0
      ? 'No entries found.'
      : end < total
        ? `Showing ${start + 1}-${end} of ${total}. Use offset=${end + 1} to continue.`
        : `Showing ${start + 1}-${end} of ${total}. End of results.`;
  return clipOutput(`${title}\n${status}\n\n${body}`);
}

function renderFileView(path: string, contents: string, offset: number, limit: number) {
  const lines = contents.split('\n');
  const total = lines.length;
  const start = Math.max(0, offset - 1);
  if (start >= total && total > 0) {
    throw new Error(`Offset ${offset} is out of range (${total} lines available).`);
  }
  const end = Math.min(start + limit, total);
  const page = lines.slice(start, end);
  const numbered = page.map((line, index) => `${start + index + 1}: ${line}`).join('\n');
  const status =
    total === 0
      ? 'File is empty.'
      : end < total
        ? `Showing lines ${start + 1}-${end} of ${total}. Use offset=${end + 1} to continue.`
        : `Showing lines ${start + 1}-${end} of ${total}. End of file.`;
  return clipOutput(`File: ${path}\n${status}\n\n${numbered}`);
}

function withAliases(base: ToolDefinition, aliases: string[]) {
  return [base.schema.name, ...aliases].map((name) => [
    name,
    {
      schema: { ...base.schema, name },
      execute: base.execute,
    },
  ] as const);
}

const listFilesTool: ToolDefinition = {
  schema: {
    name: 'list_files',
    description:
      'List files under a path inside app/. Supports recursive listing and pagination.',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Directory path, default "app".' },
        recursive: { type: 'boolean', description: 'Recursively include subdirectories.' },
        offset: { type: 'integer', description: '1-based offset for paginated listings.' },
        limit: { type: 'integer', description: 'Maximum entries to return.' },
      },
      required: [],
    },
  },
  async execute(wc, args) {
    const path = asPathArg(args.path, 'app');
    const recursive = asBoolean(args.recursive, false);
    const offset = asInteger(args.offset, 1, 1, 100_000);
    const limit = asInteger(args.limit, DEFAULT_LIST_LIMIT, 1, 5000);
    const entries = await listDirectoryEntries(wc, path, recursive);
    return renderPaged(`Directory: ${path}`, entries, offset, limit);
  },
};

const viewTool: ToolDefinition = {
  schema: {
    name: 'view',
    description:
      'View a file or directory inside app/. Files are shown with line numbers and pagination.',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Path inside app/. Defaults to app/.' },
        offset: { type: 'integer', description: '1-based line or entry offset.' },
        limit: { type: 'integer', description: 'Maximum lines or entries to return.' },
      },
      required: [],
    },
  },
  async execute(wc, args) {
    const path = asPathArg(args.path, 'app');
    const offset = asInteger(args.offset, 1, 1, 100_000);
    const limit = asInteger(args.limit, DEFAULT_VIEW_LIMIT, 1, 5000);

    try {
      const contents = await wc.fs.readFile(path, 'utf-8');
      return renderFileView(path, contents, offset, limit);
    } catch {
      const entries = await listDirectoryEntries(wc, path, false);
      return renderPaged(`Directory: ${path}`, entries, offset, limit);
    }
  },
};

const writeFileTool: ToolDefinition = {
  schema: {
    name: 'write_file',
    description:
      'Create or overwrite a file under app/. Refuses writes to generated API files.',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'File path under app/.' },
        contents: { type: 'string', description: 'Complete file contents to write.' },
        content: { type: 'string', description: 'Alias for contents.' },
      },
      required: ['path'],
    },
  },
  async execute(wc, args) {
    const path = asPathArg(args.path);
    ensureWritable(path);
    const contents = asStringArg(args, ['contents', 'content']);
    if (contents === undefined) {
      throw new Error('write_file requires "contents" (or alias "content").');
    }
    await ensureParentDirectories(wc, path);
    await wc.fs.writeFile(path, contents);
    return `Wrote ${path} (${contents.length} chars).`;
  },
};

const editFileTool: ToolDefinition = {
  schema: {
    name: 'edit_file',
    description:
      'Edit a file by replacing an exact text fragment. Supports replace_all for multiple matches.',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'File path under app/.' },
        old_string: { type: 'string', description: 'Exact text to replace.' },
        new_string: { type: 'string', description: 'Replacement text.' },
        replace_all: { type: 'boolean', description: 'Replace all matches instead of only the first.' },
        oldString: { type: 'string', description: 'Alias for old_string.' },
        newString: { type: 'string', description: 'Alias for new_string.' },
        replaceAll: { type: 'boolean', description: 'Alias for replace_all.' },
      },
      required: ['path'],
    },
  },
  async execute(wc, args) {
    const path = asPathArg(args.path);
    ensureWritable(path);
    const oldString = asStringArg(args, ['old_string', 'oldString', 'old']);
    const newString = asStringArg(args, ['new_string', 'newString', 'new']);
    if (!oldString) {
      throw new Error('edit_file requires "old_string" (or alias "oldString").');
    }
    if (newString === undefined) {
      throw new Error('edit_file requires "new_string" (or alias "newString").');
    }
    const replaceAll = asBoolean(args.replace_all ?? args.replaceAll, false);

    const source = await wc.fs.readFile(path, 'utf-8');
    let oldFragment = oldString;
    let newFragment = newString;
    let firstMatch = source.indexOf(oldFragment);

    if (firstMatch === -1) {
      const stripLinePrefix = (text: string) =>
        text
          .split('\n')
          .map((line) => line.replace(/^\s*\d+:\s?/, ''))
          .join('\n');
      const normalizedOld = stripLinePrefix(oldString);
      if (normalizedOld !== oldString) {
        oldFragment = normalizedOld;
        newFragment = stripLinePrefix(newString);
        firstMatch = source.indexOf(oldFragment);
      }
    }

    if (firstMatch === -1) {
      throw new Error(`old_string was not found in ${path}.`);
    }

    const updated = replaceAll
      ? source.replaceAll(oldFragment, newFragment)
      : source.replace(oldFragment, newFragment);
    const replacements = replaceAll ? source.split(oldFragment).length - 1 : 1;
    await wc.fs.writeFile(path, updated);
    return `Edited ${path}. Replacements: ${replacements}.`;
  },
};

const grepTool: ToolDefinition = {
  schema: {
    name: 'grep',
    description:
      'Search file contents under app/ with a regex pattern. Returns path, line, and preview.',
    parameters: {
      type: 'object',
      properties: {
        pattern: { type: 'string', description: 'Regex pattern or /pattern/flags.' },
        path: { type: 'string', description: 'Directory under app/ to search. Defaults to app/.' },
        glob: { type: 'string', description: 'Optional glob filter, e.g. *.tsx' },
        offset: { type: 'integer', description: '1-based offset for paginated matches.' },
        limit: { type: 'integer', description: 'Maximum matches to return.' },
        case_insensitive: { type: 'boolean', description: 'Force case-insensitive matching.' },
      },
      required: ['pattern'],
    },
  },
  async execute(wc, args) {
    const pattern = asStringArg(args, ['pattern']);
    if (!pattern) throw new Error('grep requires a non-empty "pattern".');
    const path = asPathArg(args.path, 'app');
    const glob = asStringArg(args, ['glob']);
    const offset = asInteger(args.offset, 1, 1, 1_000_000);
    const limit = asInteger(args.limit, DEFAULT_GREP_LIMIT, 1, 5000);
    const caseInsensitive = asBoolean(args.case_insensitive, false);

    let rx: RegExp;
    try {
      rx = parseRegex(pattern, caseInsensitive);
    } catch (error) {
      throw new Error(`Invalid regex pattern: ${error instanceof Error ? error.message : String(error)}`);
    }

    const files = await walkFiles(wc, path);
    const matches: string[] = [];

    for (const filePath of files) {
      if (isBinaryPath(filePath)) continue;
      const relativePath = filePath.slice(path.length).replace(/^\//, '');
      if (!matchesGlob(relativePath, glob)) continue;
      const source = await wc.fs.readFile(filePath, 'utf-8');
      const lines = source.split('\n');
      for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
        const line = lines[lineIndex] ?? '';
        const matchRegex = new RegExp(rx.source, rx.flags);
        if (!matchRegex.test(line)) continue;
        const preview = line.length > 220 ? `${line.slice(0, 220)}...` : line;
        matches.push(`${relativePath}:${lineIndex + 1}: ${preview}`);
      }
    }

    matches.sort((a, b) => a.localeCompare(b));
    return renderPaged(`Search results for /${pattern}/ in ${path}`, matches, offset, limit);
  },
};

const deleteFileTool: ToolDefinition = {
  schema: {
    name: 'delete_file',
    description: 'Delete a file under app/. Use recursive=true for directories.',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Path under app/ to delete.' },
        recursive: { type: 'boolean', description: 'Allow deleting non-empty directories.' },
      },
      required: ['path'],
    },
  },
  async execute(wc, args) {
    const path = asPathArg(args.path);
    ensureWritable(path);
    const recursive = asBoolean(args.recursive, false);
    await wc.fs.rm(path, { recursive, force: false });
    return `Deleted ${path}.`;
  },
};

const runtimeDiagnosticsTool: ToolDefinition = {
  schema: {
    name: 'get_runtime_diagnostics',
    description:
      'Get recent preview/dev-server terminal output captured by the host runtime.',
    parameters: {
      type: 'object',
      properties: {
        tail_lines: { type: 'integer', description: 'How many recent lines to return (default 120).' },
        tailLines: { type: 'integer', description: 'Alias for tail_lines.' },
      },
      required: [],
    },
  },
  async execute(_wc, args) {
    const tailLines = asInteger(args.tail_lines ?? args.tailLines, 120, 1, 400);
    return getRuntimeDiagnostics(tailLines);
  },
};

const restartDevTool: ToolDefinition = {
  schema: {
    name: 'restart_dev',
    description:
      'Restart the Vite dev server. Use only if hot reload has stopped working or the server crashed.',
    parameters: { type: 'object', properties: {}, required: [] },
  },
  async execute() {
    return await restartDevServer();
  },
};

const toolEntries = [
  ...withAliases(listFilesTool, ['listFiles']),
  ...withAliases(viewTool, ['read_file', 'readFile']),
  ...withAliases(writeFileTool, ['writeFile']),
  ...withAliases(editFileTool, ['edit', 'editFile']),
  ...withAliases(grepTool, []),
  ...withAliases(deleteFileTool, ['deleteFile']),
  ...withAliases(runtimeDiagnosticsTool, ['getRuntimeDiagnostics']),
  ...withAliases(restartDevTool, ['restartDev']),
];

export const tools = Object.fromEntries(toolEntries) as Record<string, ToolDefinition>;
export const toolSchemas = toolEntries.map(([, tool]) => tool.schema);

export function findTool(name: string) {
  return tools[name];
}
