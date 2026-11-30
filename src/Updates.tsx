import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { desktop } from "./storage";

export function useUpdates() {
  const [state, setState] = useState<{ version?: string; message?: string; checking?: boolean }>({});
  const active = useRef(false);
  const ready = useRef(false);
  async function check(manual = false) {
    if (!desktop || active.current || ready.current) return;
    active.current = true;
    if (manual) setState({ checking: true });
    try {
      const version = await invoke<string | null>("download_update");
      if (version) { ready.current = true; setState({ version }); }
      else if (manual) setState({ message: "Dayloom is up to date." });
    } catch (error) {
      if (manual) setState({ message: String(error) });
    } finally { active.current = false; }
  }
  useEffect(() => {
    if (!desktop) return;
    const first = window.setTimeout(() => void check(), 2500);
    const timer = window.setInterval(() => void check(), 6 * 60 * 60 * 1000);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, []);
  async function install() {
    if (active.current || !ready.current || !window.confirm("Install the downloaded update and restart Dayloom? Save any open edits first.")) return;
    active.current = true;
    setState({ message: "Starting the installer…" });
    try { await invoke("install_update"); }
    catch (error) { ready.current = false; setState({ message: String(error) }); }
    finally { active.current = false; }
  }
  return { ...state, check, install };
}
