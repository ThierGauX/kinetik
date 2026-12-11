/**
 * Union discriminée explicite pour gérer les 4 états d'interface
 * (loading skeleton, empty, error actionnable, success).
 */
export type AsyncState<T> =
  | { readonly status: "idle" }
  | { readonly status: "loading"; readonly label?: string }
  | { readonly status: "success"; readonly data: T }
  | {
      readonly status: "error";
      readonly title: string;
      readonly message: string;
      readonly actionLabel?: string;
    };

export interface EngineHealthStatus {
  readonly status: "ok";
  readonly engine: string;
  readonly version: string;
  readonly pythonVersion: string;
  readonly platform: string;
  readonly activeVariablesCount: number;
  readonly uptimeSeconds: number;
  readonly localIp?: string;
  readonly liveWebUrl?: string;
  readonly lanPinCode?: string;
}

export interface PythonFigureOutput {
  readonly format: "svg" | "png";
  readonly data: string;
  readonly caption?: string;
}

export interface PythonTableOutput {
  readonly columns: readonly string[];
  readonly rows: readonly (readonly (string | number | boolean | null)[])[];
  readonly totalRows: number;
}

export interface VariableSummary {
  readonly name: string;
  readonly typeName: string;
  readonly preview: string;
  readonly shape?: string;
}

export interface PythonExecutionResult {
  readonly ok: boolean;
  readonly executionCount: number;
  readonly stdout: string;
  readonly resultRepr: string | null;
  readonly error: string | null;
  readonly missingModule: string | null;
  readonly figures: readonly PythonFigureOutput[];
  readonly table: PythonTableOutput | null;
  readonly variables: Record<string, VariableSummary>;
  readonly durationMs: number;
}
