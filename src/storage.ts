import { invoke, isTauri } from "@tauri-apps/api/core";
import { newWorkspace, youtubeLink, type Workspace } from "../packages/domain/planner.ts";

const previewKey = "dayloom-preview-v1";
export const desktop = isTauri();
export const load = async (): Promise<Workspace> => desktop
  ? invoke("load_workspace")
  : JSON.parse(localStorage.getItem(previewKey) ?? JSON.stringify(newWorkspace()));
export const save = async (workspace: Workspace): Promise<void> => {
  if (desktop) await invoke("save_workspace", { workspace });
  else localStorage.setItem(previewKey, JSON.stringify(workspace));
};
export async function exportBackup() {
  if (desktop) return invoke<boolean>("export_backup");
  const blob = new Blob([JSON.stringify({ format: "dayloom", version: 3, workspace: await load() })], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob); link.download = "dayloom-backup.json"; link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  return true;
}
export const restoreBackup = () => invoke<Workspace | null>("restore_backup");
export async function openVideo(input: string) {
  const url = youtubeLink(input);
  if (!url) throw new Error("This YouTube link is invalid.");
  if (desktop) await invoke("open_video", { url });
  else window.open(url, "_blank", "noopener,noreferrer");
}
