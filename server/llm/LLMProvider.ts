export interface GenerateOptions {
  system?: string;
  jsonSchema?: object;
  /** Aborts when time is up. The provider must then throw a "timeout" LLMError. */
  signal?: AbortSignal;
}

export interface LLMProvider {
  generate(prompt: string, options: GenerateOptions): Promise<string>;
}
