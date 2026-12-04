import { readBackup, writeBackup } from "./backup";
self.onmessage = async (event: MessageEvent) => {
  try {
    const { action, payload } = event.data;
    const result =
      action === "read"
        ? await readBackup(payload)
        : await writeBackup(payload.data, payload.settings);
    self.postMessage({ result });
  } catch (error) {
    self.postMessage({ error: (error as Error).message });
  }
};
