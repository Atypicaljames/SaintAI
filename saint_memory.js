const fs = require("fs");
const path = require("path");

const notesPath = path.resolve(__dirname, "saintai_notes.md");

function ensureNotesFile() {
  if (!fs.existsSync(notesPath)) {
    fs.writeFileSync(
      notesPath,
      `# SaintAI Notes

## Profile

- User: Atypicaljames
- Role: SaintAI project owner
- Goal: Let Saint remember profile, projects, notes, tasks, daily journal entries, and recall information on request.

## Projects

- Current workspace: \`SaintAI\`
- Key files: \`index.html\`, \`index.js\`, \`package.json\`, \`server.js\`, \`server.py\`, \`tsconfig.json\`, \`vite.config.ts\`
- Frontend folder: \`client/\` with React/Vite source files and mixed JSX/TSX entrypoints.

## Notes

- Use this file for quick project notes and references.

## Tasks

- Use this section to track tasks and reminders.

## Daily Journal

- YYYY-MM-DD:
  - Notes:

## Obsidian Compatibility

- This file is plain Markdown and can be used inside Obsidian if you install it manually.
- I cannot install Obsidian directly from this environment, but I can keep this repo ready for Obsidian use.
`,
      "utf8",
    );
  }
}

function readNotes() {
  ensureNotesFile();
  return fs.readFileSync(notesPath, "utf8");
}

function writeNotes(content) {
  fs.writeFileSync(notesPath, content, "utf8");
}

function findSectionBounds(text, sectionTitle) {
  const header = `## ${sectionTitle}`;
  const start = text.indexOf(header);
  if (start === -1) return null;

  const afterHeader = text.indexOf("\n", start);
  const searchStart = afterHeader === -1 ? start + header.length : afterHeader + 1;
  const nextSectionMatch = text.slice(searchStart).match(/\n##\s+/);
  const end = nextSectionMatch
    ? searchStart + nextSectionMatch.index
    : text.length;

  return { start, end, headerEnd: searchStart };
}

function appendTask(taskText) {
  if (!taskText || !taskText.trim()) {
    throw new Error("Task text is required.");
  }

  const rawText = readNotes();
  const bounds = findSectionBounds(rawText, "Tasks");
  const taskLine = `- [ ] ${taskText.trim()}`;

  let updated;
  if (bounds) {
    const insertionPoint = bounds.end;
    const prefix = rawText.slice(0, insertionPoint).trimEnd();
    const suffix = rawText.slice(insertionPoint);
    updated = `${prefix}\n${taskLine}\n${suffix}`;
  } else {
    updated = `${rawText.trimEnd()}\n\n## Tasks\n\n${taskLine}\n`;
  }

  writeNotes(updated);
  return taskLine;
}

function appendJournalEntry(entryText, dateString) {
  if (!entryText || !entryText.trim()) {
    throw new Error("Journal entry text is required.");
  }

  const rawText = readNotes();
  const date = dateString || new Date().toISOString().slice(0, 10);
  const normalizedEntry = entryText
    .trim()
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => (index === 0 ? `  - Notes: ${line}` : `    - ${line}`))
    .join("\n");

  const journalLines = `- ${date}:\n${normalizedEntry}`;
  const bounds = findSectionBounds(rawText, "Daily Journal");

  let updated;
  if (bounds) {
    const insertionPoint = bounds.end;
    const prefix = rawText.slice(0, insertionPoint).trimEnd();
    const suffix = rawText.slice(insertionPoint);
    updated = `${prefix}\n${journalLines}\n${suffix}`;
  } else {
    updated = `${rawText.trimEnd()}\n\n## Daily Journal\n\n${journalLines}\n`;
  }

  writeNotes(updated);
  return { date, entry: entryText.trim() };
}

function getMemorySummary() {
  const rawText = readNotes();
  const profile = parseSection(rawText, "Profile");
  const projects = parseSection(rawText, "Projects");
  const tasks = parseSection(rawText, "Tasks");
  const journal = parseSection(rawText, "Daily Journal");

  return {
    profile: profile || "No profile data available.",
    projects: projects || "No project data available.",
    tasks: tasks || "No tasks available.",
    journal: journal || "No journal entries available.",
  };
}

function parseSection(text, sectionTitle) {
  const bounds = findSectionBounds(text, sectionTitle);
  if (!bounds) return null;
  const sectionText = text.slice(bounds.headerEnd, bounds.end).trim();
  return sectionText.length > 0 ? sectionText : null;
}

module.exports = {
  readNotes,
  appendTask,
  appendJournalEntry,
  getMemorySummary,
};
