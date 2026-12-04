import type { Snapshot, Settings } from "../domain/models";
import type { BackupResult } from "../formats/backup";
function run<T>(action: string, payload: unknown): Promise<T> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(
      new URL("../formats/backup.worker.ts", import.meta.url),
      { type: "module" },
    );
    worker.onmessage = (e) => {
      worker.terminate();
      if (e.data.error) reject(new Error(e.data.error));
      else resolve(e.data.result);
    };
    worker.onerror = () => {
      worker.terminate();
      reject(
        new Error(
          "Sicherung konnte nicht verarbeitet werden. Deine gespeicherten Daten bleiben erhalten.",
        ),
      );
    };
    worker.postMessage({ action, payload });
  });
}
export const importBackup = (file: Blob) => run<BackupResult>("read", file);
export const exportBackup = (data: Snapshot, settings: Settings) =>
  run<Blob>("write", { data, settings });
