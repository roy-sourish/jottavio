export interface LanguageOption {
  value: string; // written after the ``` in a Markdown export
  label: string;
}

const LANGUAGES: LanguageOption[] = [
  { value: "plaintext", label: "Plain text" },
  { value: "bash", label: "Bash" },
  { value: "c", label: "C" },
  { value: "cpp", label: "C++" },
  { value: "csharp", label: "C#" },
  { value: "css", label: "CSS" },
  { value: "go", label: "Go" },
  { value: "html", label: "HTML" },
  { value: "java", label: "Java" },
  { value: "javascript", label: "JavaScript" },
  { value: "json", label: "JSON" },
  { value: "kotlin", label: "Kotlin" },
  { value: "markdown", label: "Markdown" },
  { value: "php", label: "PHP" },
  { value: "python", label: "Python" },
  { value: "ruby", label: "Ruby" },
  { value: "rust", label: "Rust" },
  { value: "sql", label: "SQL" },
  { value: "swift", label: "Swift" },
  { value: "typescript", label: "TypeScript" },
  { value: "yaml", label: "YAML" },
];

/**
 * The choices for a code block. The AI can name a language that isn't in the
 * list; without an entry of its own, the picker would show the wrong one.
 */
export const languageOptions = (current: string): LanguageOption[] =>
  LANGUAGES.some((l) => l.value === current)
    ? LANGUAGES
    : [...LANGUAGES, { value: current, label: current }];
