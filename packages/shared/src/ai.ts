import type { KinetikBlock } from "./document";

export type AiProviderId =
  | "ollama-local"
  | "gemini-cloud"
  | "openai-cloud"
  | "anthropic-cloud"
  | "kinetik-builtin";

export type AiTransformAction =
  | "polish"
  | "summarize"
  | "to_latex"
  | "to_bullets"
  | "explain_code"
  | "add_docstring"
  | "generate_tests";

export interface AiProviderConfig {
  readonly provider: AiProviderId;
  readonly model: string;
  readonly ollamaUrl: string;
  readonly apiKeySet: boolean;
  readonly mentorMode: boolean;
  readonly lanShareEnabled: boolean;
  readonly availableOllamaModels: readonly string[];
}

export interface DiffLine {
  readonly kind: "same" | "remove" | "add";
  readonly text: string;
}

export interface AiDebugFixResult {
  readonly providerUsed: AiProviderId;
  readonly explanation: string;
  readonly fixedCode: string;
  readonly diff: readonly DiffLine[];
}

export interface RagCitation {
  readonly documentId?: string | null;
  readonly blockId?: string | null;
  readonly sourceTitle: string;
  readonly filename: string;
  readonly excerpt: string;
  readonly score: number;
}

export interface AiChatMessage {
  readonly id: string;
  readonly role: "user" | "assistant";
  readonly content: string;
  readonly providerUsed?: AiProviderId | "kinetik-nano";
  readonly citations?: readonly RagCitation[];
  readonly generatedBlocks?: readonly KinetikBlock[];
  readonly createdAtIso: string;
}
