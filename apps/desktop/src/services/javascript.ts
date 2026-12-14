export function computeJS(source: string): Promise<{ text: string }> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(
      new URL("./javascript.worker.ts", import.meta.url),
      { type: "module" },
    );
    const stop = () => {
      clearTimeout(timer);
      worker.terminate();
    };
    const timer = setTimeout(() => {
      stop();
      reject(Error("Temps de calcul dépassé"));
    }, 6000);
    worker.onerror = (e) => {
      stop();
      reject(Error(e.message));
    };
    worker.onmessage = ({ data }) => {
      stop();
      if (data.error) reject(Error(data.error));
      else resolve(data);
    };
    worker.postMessage(source);
  });
}
