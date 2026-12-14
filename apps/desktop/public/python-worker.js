const indexURL = new URL("python/0.27.7/", self.location.href).href;
async function initialize() {
  importScripts(indexURL + "pyodide.js");
  const runtime = await loadPyodide({
    indexURL,
    env: { MPLBACKEND: "Agg", MPLCONFIGDIR: "/tmp/kinetik-mpl" },
  });
  await runtime.loadPackage(["matplotlib", "pandas"]);
  for (const [name, url] of [
    ["kernel", indexURL + "kernel.py"],
    ["turtle", "turtle.py"],
    ["lab", "lab.py"],
  ]) {
    const response = await fetch(url);
    if (!response.ok) throw Error(name);
    runtime.FS.writeFile(name + ".py", await response.text());
  }
  runtime.runPython(`
import json, os, math
os.environ["MPLBACKEND"]="Agg"
from lab import laboratory
from kernel import InProcessKernel
kernel = InProcessKernel()
def run_lab(request):
    return laboratory(request, kernel._namespace)

def run_cell(source):
    result = kernel.execute(source)
    payload = result.to_dict()
    if result.table:
        result.table["rows"] = [[None if isinstance(cell, float) and not math.isfinite(cell) else cell for cell in row] for row in result.table["rows"]]
    return json.dumps(payload,default=str)
`);
  return runtime;
}
let ready;
self.onmessage = async ({ data }) => {
  try {
    const runtime = await (ready ??= initialize());
    const lab = typeof data !== "string";
    if (lab && data.mode === "sql") await runtime.loadPackage("sqlite3");
    if (lab ? data.mode === "cas" : /\bsympy\b/.test(data))
      await runtime.loadPackage("sympy");
    if (!lab && /\bsqlite3\b/.test(data)) await runtime.loadPackage("sqlite3");
    const run = runtime.globals.get(lab ? "run_lab" : "run_cell");
    try {
      self.postMessage({
        result: JSON.parse(run(lab ? JSON.stringify(data) : data)),
      });
    } finally {
      run.destroy();
    }
  } catch (error) {
    self.postMessage({ error: String(error) });
  }
};
