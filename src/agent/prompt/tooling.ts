import { stripIndents } from './strip-indent';

export function tooling() {
  return stripIndents`
    <tooling>
      <available_tools>
        Use only these tools:
        list_files, listFiles, view, read_file, readFile, write_file, writeFile,
        edit_file, edit, editFile, grep, delete_file, deleteFile,
        get_runtime_diagnostics, getRuntimeDiagnostics, restart_dev, restartDev.
      </available_tools>

      <general_rules>
        Read before you write when context is uncertain.
        Prefer small focused edits to existing files.
        If a tool call fails, inspect the error, adjust, and retry.
        Never attempt to edit anything outside app/.
        Never try to modify app/api-client.ts or app/api-types.ts.
      </general_rules>

      <tool_usage_hints>
        Use view/read_file with offset+limit for large files.
        Use edit_file for precise replacements and write_file for full rewrites/new files.
        Use grep to discover usages before refactoring.
        Use get_runtime_diagnostics before finalizing when runtime health is uncertain.
        Use restart_dev only if HMR is broken or the dev server crashed.
      </tool_usage_hints>
    </tooling>
  `;
}
