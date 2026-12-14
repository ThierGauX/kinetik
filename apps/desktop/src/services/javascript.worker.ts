import variant from "@jitl/quickjs-singlefile-cjs-release-sync";
import {
  newQuickJSWASMModuleFromVariant,
  shouldInterruptAfterDeadline,
} from "quickjs-emscripten-core";
self.onmessage = async ({ data }) => {
  try {
    const js = await newQuickJSWASMModuleFromVariant(variant);
    const value = js.evalCode(data, {
      memoryLimitBytes: 32 * 1024 * 1024,
      shouldInterrupt: shouldInterruptAfterDeadline(Date.now() + 2200),
    });
    self.postMessage({
      text: String(JSON.stringify(value, null, 2) ?? value).slice(0, 16000),
    });
  } catch (e) {
    self.postMessage({ error: String(e) });
  }
};
