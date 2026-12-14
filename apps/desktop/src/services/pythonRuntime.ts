import { engineClient } from "./engineClient";
import type { PythonExecutionResult } from "@kinetik/shared";

export const nativePython = import.meta.env.VITE_KINETIK_PYTHON === "native";
let worker: Worker | undefined;
let owner = "";
let queue = Promise.resolve();
export function runCell(
  id: string,
  code: string,
): Promise<PythonExecutionResult> {
  if (nativePython) return engineClient.executePython(code);
  return dispatch<PythonExecutionResult>(id, code);
}
export interface LabResult {
  text: string;
  latex?: string;
  frames?: { line: number; event: string; variables: Record<string, string> }[];
}
export interface LabRequest {
  mode: "cas" | "sql" | "debug";
  code: string;
  action?: string;
  point?: string;
}
export function runLab(id: string, request: LabRequest) {
  return dispatch<LabResult>(id, request);
}
function dispatch<T>(id: string, code: string | LabRequest) {
  const job = queue.then(
    () =>
      new Promise<T>((resolve, reject) => {
        if (owner !== id) {
          worker?.terminate();
          worker = undefined;
          owner = id;
        }
        const current = (worker ??= new Worker("/python-worker.js"));
        const fail = (message: string) => {
          clearTimeout(timer);
          current.terminate();
          worker = undefined;
          reject(new Error(message));
        };
        const timer = setTimeout(
          () =>
            fail(
              "Exécution interrompue après 60 secondes. Les variables ont été réinitialisées.",
            ),
          60000,
        );
        current.onmessage = ({ data }) => {
          clearTimeout(timer);
          if (data.error) fail(data.error);
          else resolve(data.result);
        };
        current.onerror = (e) =>
          fail(e.message || "Impossible de démarrer Python.");
        current.postMessage(code);
      }),
  );
  queue = job.then(
    () => {},
    () => {},
  );
  return job;
}
