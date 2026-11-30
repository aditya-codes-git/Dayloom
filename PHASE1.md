# Dayloom Phase 1

Dayloom is an offline Windows planner for tasks, scheduled work, daily habits, and YouTube links. The first build is an internal alpha. See [the implementation plan](implementation_plan.md) for the release and integration work planned for later phases.

## Run locally

Use Node 24 LTS, pnpm 11.25, Rust stable for x64 MSVC, the Visual Studio C++ toolchain with a Windows SDK, and WebView2. See the [Tauri Windows prerequisites](https://v2.tauri.app/start/prerequisites/).

| Command | Purpose |
| --- | --- |
| `pnpm install --frozen-lockfile` | Install locked JavaScript dependencies |
| `pnpm dev` | Open the frontend in a browser at localhost:1420 for UI review |
| `pnpm tauri dev` | Run the Windows app with native persistence and backup dialogs |
| `pnpm test` | Check date, time-block and YouTube URL rules |
| `cargo test --manifest-path src-tauri/Cargo.toml` | Test the database migration, persistence, backup validation and link allowlist |
| `pnpm tauri build --target x86_64-pc-windows-msvc` | Build the internal NSIS setup EXE |

The browser preview uses browser storage and is separate from the Windows workspace. In the Windows app, SQLite stores the workspace in the local application data folder for the current user. Export and restore use versioned JSON. Restoring creates a safety export under the local Dayloom recovery folder before replacing the active data. Task search currently filters the loaded workspace in memory. An indexed search query is subject to benchmarking on the larger fixture.

## Daily workflow

1. Open Today and use Ctrl+N to create a task. Leave it unscheduled or plan it for the displayed date.
2. Open the task details to enter a deadline, notes, priority, tags and checklist. Paste a YouTube link, attach it and save. Select **Open video** or **Open playlist** to use the system browser.
3. Select **Schedule** or drop the task on a calendar date. Specify a start and end. The deadline stays in place when you change a work block.
4. Add a habit, log it, and complete the task. Open Learning to revisit the saved link. Use Ctrl+K to find tasks and resource notes.
5. Open Settings to change the theme or export and restore your workspace.

The task-breakdown preview uses preset examples. It helps review the proposed UI before adding Groq in Phase 2. Recurrence, notifications, in-app playback, calendar connectors, and cloud sync are planned for later phases.

## Windows acceptance checklist

- Install the x64 setup EXE on a clean Windows 11 machine with a standard local user. Check the WebView2 prerequisite and Start menu launch.
- Create a task with deadline, resource, and checklist. Schedule two blocks. Change one block's date and confirm the deadline and second block stay in place.
- Log a habit and complete the task. Disconnect from the network, close the app, and reopen. Confirm the workspace remains usable and records persist.
- Export a populated backup and restore it in a fresh workspace. Try an invalid backup and verify the current data survives. On a valid replacement, check the pre-restore copy.
- Toggle both themes, exercise keyboard actions, and check 125% and 150% scaling. Run on a real low-end laptop with a large history and measure startup, CPU, memory, and calendar interaction.
- Reopen the Windows application from an installer upgrade and check migrated data before gating Phase 2.

The Windows alpha workflow builds an unsigned installer artifact for internal review. Public distribution and signed update feeds are separate release milestones.
