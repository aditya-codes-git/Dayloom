# Dayloom reference library

Research snapshot: 30 November 2026. This is a planning reference for Dayloom, a Windows desktop app for tasks, calendar planning, habits, and learning. The links point primarily to product makers, platform documentation, standards, and open-source projects. Product observations come from published material. Suggested Dayloom behaviors, priority, and performance gates are proposals for review. Verify vendor terms, pricing, library licenses, and system requirements before committing to a dependency.

## Contents

- [Product and feature benchmarks](#product-and-feature-benchmarks)
- [Desktop UI and interaction](#desktop-ui-and-interaction)
  - [Visual reference gallery](#visual-reference-gallery)
- [Integration research](#integration-research)
- [Architecture and future mobile](#architecture-and-future-mobile)
- [Performance and accessibility](#performance-and-accessibility)
- [Windows installation and updates](#windows-installation-and-updates)
- [Prototype and beta evaluation](#prototype-and-beta-evaluation)

## Product and feature benchmarks

Start with **TickTick** for the broad personal workflow, **Sunsama** for daily planning, **Things** for task interaction, **Super Productivity** for local-first focus tracking, and **Notion / Readwise Reader** for learning resources. Things is a Mac and iOS reference. Judge each product against the same tasks in the evaluation section.

| Reference | Study | Dayloom design question |
| --- | --- | --- |
| [TickTick features](https://ticktick.com/features), [Windows download](https://ticktick.com/download), [plan limits](https://ticktick.com/about/upgrade) | Task capture, recurring reminders, calendar views, habit logs, focus timers and statistics | Can Today show tasks, work sessions, and habits without making the app feel crowded? |
| [Sunsama timeboxing](https://help.sunsama.com/docs/usage-guides/timeboxing/), [workspace navigation](https://help.sunsama.com/docs/usage-guides/workspace-navigation/), [daily planning](https://help.sunsama.com/docs/usage-guides/daily-planning/) | Working sessions, internal versus external calendars, and daily planning routines | Can you plan a realistic day while leaving flexible tasks unscheduled? |
| [Morgen integrations](https://www.morgen.so/integrations), [product and plans](https://www.morgen.so/pricing) | Multiple calendars, tasks alongside events, and calendar-led scheduling | How should Dayloom show the source and editability of each event? |
| [Akiflow integrations](https://akiflow.com/integrations), [desktop app](https://product.akiflow.com/articles/0883150-desktop-app) | Unified inbox, imports from other apps, desktop shortcuts and links | How quickly can you capture something, find it later, and schedule it? |
| [Todoist plans and features](https://www.todoist.com/pricing), [product](https://www.todoist.com/) | Quick Add, filters, project organization, deadlines and task duration | How few steps does it take to set a priority, assign a project, and adjust a date? |
| [Things](https://culturedcode.com/things/), [Things URL scheme](https://culturedcode.com/things/support/articles/2803573/) | Calm task lists, Today and Upcoming, clear grouping, and deep links | How much context can a single task row convey before the detail panel opens? |
| [Amazing Marvin feature index](https://amazingmarvin.com/features/all/), [day planning](https://amazingmarvin.com/features/day-planning/) | Do dates, due dates, defer dates, time estimates, capacity and optional features | Can Dayloom keep setup simple while giving users a realistic sense of capacity? |
| [Structured](https://structured.app/) | A day presented as a continuous visual timeline | When is a timeline easier to scan than a calendar grid? |
| [Any.do My Day](https://www.any.do/daily-planner/) | A daily selection of tasks from a larger backlog | Should Today support a task without forcing it into an hour slot? |
| [Fantastical](https://fantastical.com/) | Calendar navigation and natural-language event input | Can the capture field show the interpreted date before a user saves? |
| [Motion](https://www.usemotion.com/pricing), [Reclaim](https://reclaim.ai/) | Automatic scheduling, focus time, and calendar changes | What should users preview, approve, lock, or undo if scheduling suggestions arrive later? |
| [Griply](https://griply.app/), [Habitica](https://habitica.com/) | Goals linked to tasks and habits, feedback and motivation | Should habit progress show weekly consistency alongside streaks? |
| [Toggl Track](https://toggl.com/track/), [Super Productivity](https://github.com/super-productivity/super-productivity) | Actual time tracking, focus sessions, an offline personal workflow and integration boundaries | How should the app handle an interrupted timer and compare planned time with actual time? |
| [Vikunja](https://vikunja.io/) | A self-hosted task manager and ownership of task data | What export and recovery options would give users control over their data? |
| [Day One](https://dayoneapp.com/) | Dated journal entries and browsing earlier reflections | How much journaling belongs in a daily review before it becomes a separate workflow? |
| [Notion embeds](https://www.notion.com/help/embed-and-connect-other-apps), [Notion databases](https://www.notion.com/pricing) | Videos alongside notes and flexible resource collections | What should a learning record make possible beyond saving a link? |
| [Readwise Reader](https://docs.readwise.io/reader/docs/faqs), [Raindrop.io](https://raindrop.io/) | Capture, library organization, search, and enriching saved resources | Can a pasted link be saved immediately and organized when the user is ready? |
| [Linear](https://linear.app/), [Raycast](https://www.raycast.com/) | Compact lists, fast actions, keyboard navigation and command discovery | Can the same action be found in its visible control, context menu, and keyboard interface? |

### Feature implications for Dayloom

| Workflow | Candidate behavior | Case to get right |
| --- | --- | --- |
| Capture | One keyboard entry point for tasks and links. Show interpreted dates before saving. | Press Enter to save, Escape to dismiss, and keep the draft if interrupted. Dates typed in notes should remain plain text unless deliberately parsed. |
| Organize | Inbox, projects, priorities, tags, subtasks, search, and a task inspector. | Moving an item between projects keeps its notes, history and scheduled sessions. |
| Plan | Separate due date, planned day and timed work sessions. Support several sessions per task and unscheduled work. | Drag one session to Thursday while the Friday deadline stays intact. Offer a keyboard scheduling action alongside drag and drop. |
| Repeat | Distinguish fixed calendar recurrence from recurrence after completion. Support an individual occurrence and the series where applicable. | Completing a late occurrence has a clearly defined effect on the next occurrence. Skipping, editing and undo preserve history. |
| Remind | Notifications with snooze and predictable recovery after sleep or reopening. | Define what happens while the PC sleeps or the app is closed, and how duplicate or stale reminders are suppressed. |
| Focus | Task-linked timer, pause/resume and an editable session history. | A restart or sleep preserves the session state. The user can correct recorded time. |
| Track | Check-off and numeric habits with day/week history. | Distinguish skipped, missed and logged entries. Use the intended calendar day when a user travels or changes time zones. |
| Learn | Save a video or playlist in Library, link it to tasks, add notes, save timestamps, and mark progress. | The same resource can appear in more than one task. Saving a URL works offline, and the learning notes stay available if the video disappears. |
| Review | Show completed work, unfinished work, planned versus actual time, habits, and a short reflection. | Offer explicit rescheduling and undo. Reviews present recorded focus time separately from estimates. |
| Recover | Local backup, restore, export and clear feedback on errors. | A failed restore or app upgrade leaves the current data recoverable. |

## Desktop UI and interaction

| Reference | Review for Dayloom |
| --- | --- |
| [Apple design for macOS](https://developer.apple.com/design/human-interface-guidelines/designing-for-macos), [sidebars](https://developer.apple.com/design/human-interface-guidelines/sidebars), [toolbars](https://developer.apple.com/design/human-interface-guidelines/toolbars) | Use window hierarchy, spacing, quiet navigation and clear placement of primary actions as inspiration for an original Dayloom design. |
| [Apple motion](https://developer.apple.com/design/human-interface-guidelines/motion) | Use animation to show what changed, such as a work session moving or an inspector opening. |
| [Windows title bar](https://learn.microsoft.com/en-us/windows/apps/develop/title-bar), [Windows Mica](https://learn.microsoft.com/en-us/windows/apps/design/style/mica) | Keep Windows resizing, snap, and caption controls familiar. Prototype one subtle background treatment and an opaque version with matching contrast. |
| [WAI-ARIA interaction patterns](https://www.w3.org/WAI/ARIA/apg/patterns/), [WCAG 2.2](https://www.w3.org/TR/WCAG22/) | Reference semantics and keyboard behavior for dialogs, menus, comboboxes and grids. Use WCAG as a practical accessibility benchmark for a web-rendered interface. |
| [Lucide](https://lucide.dev/), [FullCalendar documentation](https://fullcalendar.io/docs) | Reference a coherent icon family and calendar interactions. Confirm license and keyboard coverage for the specific components considered. |

**Visual direction.** Start with a quiet sidebar, a strong selected state, readable typography, thin separators, and one restrained accent. Use color plus labels or icons for task status. Design light and dark palettes together. Keep surfaces mostly opaque and test translucency on the weakest target device. Use motion selectively, with a proposed 120–200 ms range for frequent actions and a reduced-motion setting.

**Screens to collect for visual review.** Use the linked product pages as source images and capture comparable states during hands-on review. Keep screenshots labeled with product, platform, source, and date.

1. **Today.** Compare Things and TickTick for task density, then Sunsama and Structured for time. Show priorities, unscheduled tasks, and a timeline. Check that the layout still works when the window is narrow.
2. **Calendar.** Compare Morgen, Fantastical, and Sunsama. Include a selected event, an overlapping event, all-day items, a deadline, and a work session.
3. **Task inspector.** Compare Todoist and Linear. Show inline title editing, dates, checklist, attachments, and undo with a believable long task title.
4. **Learning session.** Compare Notion and Reader. Show an optional video player, timestamped notes, and a browser fallback. Include a loading or unavailable state.
5. **Habits and review.** Compare TickTick, Griply and Day One. Show a week with a mix of completed, unlogged, and intentionally skipped days.
6. **Window and controls.** Compare command search, menus, keyboard traversal, split panes, long text, empty states, high contrast, and display scaling in both themes.

### Visual reference gallery

Official product screenshots and demos, collected 30 November 2026. The captions explain what to study for Dayloom. Each source page also provides a fallback if its hosted image does not render in your Markdown viewer.

#### Things for macOS — light and dark hierarchy

![Things for macOS in light mode with a quiet sidebar and an open task](https://culturedcode.com/frozen/2018/09/things-mojave-1-light-small-50.jpg)

![Things for macOS in dark mode showing the same task layout](https://culturedcode.com/frozen/2018/09/things-mojave-1-dark-small-55.jpg)

Study the same interface in both themes. Keep the selection easy to locate, use subtle differences between surfaces, and give the task title more visual weight than its dates and metadata. These are historical macOS screenshots. [Source: Cultured Code’s Night and Day](https://culturedcode.com/things/blog/2018/09/night-and-day/)

#### Sunsama — tasks beside the daily timeline

![Sunsama desktop workspace with a sidebar, daily task columns, and a calendar timeline](https://pub-f7ae218077e542729e28e6f8f45a9a40.r2.dev/images/689dccdcc5a4dd323c07127c_Main%20container.svg)

Study how the task list and schedule stay visible together. For Dayloom, show whether a task is planned for the day or reserved for a specific hour. [Source: Sunsama](https://www.sunsama.com/)

![Sunsama calendar working-session details in a popover](https://pub-37dd0e021abc49ef9686b2ccbe48ab5f.r2.dev/images/working-session-popout-4fbb178fd1b2a21e.png)

Use this as a reference for editing a calendar block in place and keeping a path back to its parent task. [Source: Sunsama’s timeboxing guide](https://help.sunsama.com/docs/usage-guides/timeboxing/)

#### TickTick — task inspector, calendar, and habits

![TickTick multi-column list view with task details](https://d107mjio2rjf74.cloudfront.net/sites/res/newFeatures/tick/feature5/list.png)

Study how the selected task opens beside the list. Keep a short path from scanning tasks to editing their checklist, schedule, and notes. [Source: TickTick’s list view](https://ticktick.com/features)

![TickTick monthly calendar view](https://d107mjio2rjf74.cloudfront.net/sites/res/newFeatures/tick/feature4/month.png)

Study date and event legibility in a packed month. Give deadlines, events, and work sessions distinct markers in Dayloom. [Source: TickTick’s calendar views](https://ticktick.com/features)

![TickTick habit tracker with progress indicators](https://d107mjio2rjf74.cloudfront.net/sites/res/newFeatures/tick/feature6/habit.png)

Study the balance between quick check-ins and progress history. Give missed, skipped, and completed days each a recognizable state. [Source: TickTick’s Habit Tracker](https://ticktick.com/features)

#### Super Productivity and Linear — a quieter dark sidebar

![Super Productivity in dark mode with a sidebar and the daily task list](https://super-productivity.com/_astro/home-daily-plan-dark.Ct9e7GZl_Z2gJTPK.webp)

Study the spacing and contrast that keep navigation legible without pulling attention away from the main view. Linear’s design article includes annotated before-and-after sidebar screenshots. [Screenshot source: Super Productivity](https://super-productivity.com/) · [Supporting reference: Linear’s design refresh](https://linear.app/now/behind-the-latest-design-refresh)

#### Things Quick Find — keyboard-first search

![Things Quick Find overlay on macOS](https://static.culturedcode.com/things/videos/2017-05-18-website-videos/7-quickfind-mac.png)

Study how a compact, focused search surface keeps you in the flow. Dayloom search should show enough context to tell apart a task, project, and saved video with similar names. [Source: Cultured Code’s Quick Find](https://culturedcode.com/things/features/)

#### Structured — a timeline that fits a small screen

![Structured mobile app showing a vertical daily timeline](https://structured.app/_next/image?dpl=dpl_Dk9dCVmARckFzndMS92ymMpLQj91&q=75&url=%2Fassets%2Fphone-mockup.webp&w=3840)

Study how chronological order and time labels survive on a narrow display. This is a reference for Dayloom’s narrow desktop layout and eventual phone app. [Source: Structured](https://structured.app/)

#### Super Productivity — focus and work history

![Super Productivity focus mode with a Pomodoro timer and focus options](https://super-productivity.com/_astro/home-focus-pomodoro.D-e3Va6z_1CvdO7.webp)

Study how a focus screen makes the current task and timer easy to read. Dayloom’s learning session should give a similar amount of room to the video and notes. [Source: Super Productivity’s focus mode](https://super-productivity.com/)

![Super Productivity daily history showing tasks and recorded time](https://super-productivity.com/_astro/home-work-history.DnYkH2vP_j7uEy.webp)

Study how a day’s total relates to individual sessions and use that pattern for Dayloom’s planned-versus-actual review. [Source: Super Productivity’s work history](https://super-productivity.com/)

#### Readwise Reader — video alongside learning material

![Animated demonstration of resizing the YouTube player in Readwise Reader](https://docs.readwise.io/images/resize-yt-video.gif)

Study how resizing the player leaves reading material accessible. Try that balance with Dayloom’s own timestamped notes and a visible Open in YouTube action. [Source: Readwise’s YouTube video guide](https://docs.readwise.io/reader/docs/faqs/videos)

## Integration research

| Integration | Primary references | Candidate approach and constraints |
| --- | --- | --- |
| YouTube video and playlists | [IFrame Player API](https://developers.google.com/youtube/iframe_api_reference), [required player functionality](https://developers.google.com/youtube/terms/required-minimum-functionality), [playlist items](https://developers.google.com/youtube/v3/docs/playlistItems/list), [quota costs](https://developers.google.com/youtube/v3/determine_quota_cost) | Start with saved URLs, manually recorded progress, and browser playback. Test embedded playback in the packaged Windows app, including client identity/referrer requirements and error 153. Provide Open in YouTube for restricted or unavailable embeds. Evaluate the Data API only when metadata or playlist expansion is needed. |
| Google Calendar | [Incremental sync](https://developers.google.com/workspace/calendar/api/guides/sync), [recurring events](https://developers.google.com/workspace/calendar/api/guides/recurringevents), [desktop OAuth](https://developers.google.com/identity/protocols/oauth2/native-app) | Begin with read-only calendar visibility as an opt-in integration. Store external identity per provider account and calendar. Handle expired sync tokens with a full resync. Evaluate explicit calendar write-back once imported events and local work sessions are clearly differentiated. |
| Google Tasks | [REST API](https://developers.google.com/workspace/tasks/reference/rest), [task resource](https://developers.google.com/workspace/tasks/reference/rest/v1/tasks) | Treat Tasks as a separate connector. Check each field before promising round-trip sync. The API's due field is date-only in effect, so store Dayloom's scheduled hours and work sessions separately. |
| Outlook and Microsoft 365 | [Microsoft Graph calendar delta](https://learn.microsoft.com/en-us/graph/delta-query-events) | Investigate after Google Calendar. Track change state for the appropriate calendar view and date range. Check delegated access and tenant restrictions. |
| Calendar file import and export | [iCalendar RFC 5545](https://www.rfc-editor.org/rfc/rfc5545), [IANA Time Zone Database](https://www.iana.org/time-zones) | Offer selective import/export using stable event IDs. Test date-only items, floating times, recurring exceptions, time zones and duplicate imports. |
| CalDAV | [RFC 4791](https://www.rfc-editor.org/rfc/rfc4791) | Investigate provider by provider. Server capabilities, authentication and recurrence behavior need compatibility testing. |
| Browser capture | [Chrome extension native messaging](https://developer.chrome.com/docs/extensions/develop/concepts/native-messaging), [Things deep link reference](https://culturedcode.com/things/support/articles/2803573/) | Paste from clipboard first. Evaluate deep links or a browser extension only after confirming the capture flow is valuable. Validate all incoming URLs; let users decide what gets saved. |
| Future mobile capture | [Expo sharing](https://docs.expo.dev/versions/latest/sdk/sharing/), [app links and deep links](https://docs.expo.dev/linking/into-your-app/) | Explore sending a YouTube link from the phone's share sheet directly to the same library. Prototype on both mobile platforms before promising support. |
| Desktop reminders | [Windows app notifications](https://learn.microsoft.com/en-us/windows/apps/develop/notifications/app-notifications/) | Verify the exact packaged-app behavior when running, minimized, closed, asleep and resumed. Calendar sync and reminders should each expose separate status. |

**Integration order to evaluate.** First make local tasks, a built-in calendar, and YouTube links work end to end. After that, compare one-time import, read-only external events, and full write-back as separate steps. Provide clear account and source labels, distinguish imported data from Dayloom data, and design disconnect/reconnect and duplicate prevention alongside the happy path.

## Architecture and future mobile

| Candidate or reference | What it helps evaluate |
| --- | --- |
| [Tauri v2 Windows installer](https://v2.tauri.app/distribute/windows-installer/), [WebView2 distribution](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution) | First desktop candidate to benchmark. A system WebView, Rust desktop shell, and web UI offer flexibility, with WebView installation and playback behavior to validate. |
| [Electron updater](https://www.electronjs.org/docs/latest/api/auto-updater/), [Electron Forge](https://www.electronforge.io/) | Useful fallback and comparison on the same hardware. It bundles its own rendering runtime, so measure download size, process-tree RAM and idle CPU. |
| [WinUI 3](https://learn.microsoft.com/en-us/windows/apps/winui/winui3/), [Flutter for Windows](https://docs.flutter.dev/platform-integration/windows/building) | Compare Windows integration and native feel with a cross-platform UI option. Both can use a shared API and separate device-specific integrations. |
| [Local-first software](https://www.inkandswitch.com/local-first/), [SQLite WAL](https://sqlite.org/wal.html), [FTS5](https://sqlite.org/fts5.html), [SQLite Backup API](https://sqlite.org/backup.html) | Reference reliable local writes, search, and consistent backups. Evaluate search speed and recovery with realistic histories. |
| [OpenAPI Initiative](https://openapis.org/), [OAuth for native apps](https://www.rfc-editor.org/rfc/rfc8252) | Define a versioned client-neutral boundary and use a browser-based native authorization flow with appropriate secure token storage. |
| [PowerSync](https://powersync.com/), [Electric Sync](https://electric.ax/docs/sync/), [Automerge](https://automerge.org/docs/) | Compare managed database sync, Postgres-backed synchronization, and document conflict handling. Test support for the chosen desktop and mobile clients, offline writes, migrations, conflict behavior, hosting cost and account isolation. |
| [Expo authentication](https://docs.expo.dev/develop/authentication/), [Flutter Windows docs](https://docs.flutter.dev/platform-integration/windows/building) | Future mobile client study. Sharing an API and domain rules leaves room for a phone-sized experience and native notifications, secure storage and share sheets. |

**Recommended shape for evaluation.** Windows writes immediately to a local SQLite database. A future optional account connects desktop and mobile to the same versioned sync service and per-account cloud data store. Maintain stable IDs, migration history, deleted-item tracking, and a queue of pending local changes. Use explicit sync states and design a retry that safely tolerates an interruption after the server saves an operation.

**Model decisions to capture early.** Store deadlines, calendar days, timed sessions and recurrence anchors as distinct concepts. Use the relevant timezone for calendar intent. Keep video resources separate from their task links. Keep actual focus sessions separate from planned work blocks. Define a policy for concurrent edits and deletes, duplicate reminders, and old clients encountering new fields. Preserve competing note edits or offer a recovery path instead of silently discarding one.

**Sync proof before committing to a vendor.** Edit the same task from two offline clients, reconnect in both orders, and inspect the outcome. Repeat for deletion versus modification, completion of the same recurring occurrence, edits to separate fields, device clock skew, expired sessions, and schema upgrades with pending operations. Verify account isolation and that a user can export their data. The first Windows beta can run locally without signing in while these contracts are designed.

## Performance and accessibility

| Reference | What to measure or test |
| --- | --- |
| [High-performance CSS animations](https://web.dev/articles/animations-guide), [DevTools performance analysis](https://developer.chrome.com/docs/devtools/performance) | Prefer transform and opacity for common transitions where appropriate. Profile actual frame time and repaint costs for animations, scrolling and calendar interactions. |
| [Windows Performance Recorder](https://learn.microsoft.com/en-us/windows-hardware/test/wpt/windows-performance-recorder), [TanStack Virtual](https://tanstack.com/virtual/latest/docs/introduction) | Measure cold starts and all app processes. Trial virtualization for large lists and confirm that keyboard navigation and search focus still work. |
| [WCAG 2.2](https://www.w3.org/TR/WCAG22/), [ARIA patterns](https://www.w3.org/WAI/ARIA/apg/patterns/), [Playwright](https://playwright.dev/docs/intro) | Check text contrast, labels, focus order, keyboard alternatives and reduced motion. Use automated browser checks where appropriate and manually test the installed app on Windows with Narrator. |

Suggested benchmark setup for the first prototype: a real 4 GB Windows laptop with an entry-level CPU, integrated graphics, and a 60 Hz display. Record exact specifications, OS and WebView versions, power mode and dataset. Compare cold start to interactive Today, idle CPU and total process-tree RAM, input delay, scroll/drag frame times, installer size, and optional player overhead. Run scenarios with roughly 5,000 historical tasks plus habit and focus history. Test on battery, offline, while updating state, and at 100%, 125% and 150% scaling. Set release budgets after recording the first baseline.

Design for low idle cost. Create the video player only when the user opens it, release it on close, keep sync and backup work off the hot UI path, and turn off decorative animations when the app is idle. Verify that keyboard focus, contrast, and the meaning of status markers survive reduced effects.

## Windows installation and updates

| Topic | Primary reference | Dayloom application |
| --- | --- | --- |
| Shareable Windows installer | [Tauri Windows installer](https://v2.tauri.app/distribute/windows-installer/), [WebView2 Runtime distribution](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution) | Evaluate a per-user NSIS setup EXE. Decide how the installer handles a missing WebView2 Runtime, including on a PC without internet. Document tested Windows versions and CPU architectures. |
| Windows support | [Windows 10 ESU](https://learn.microsoft.com/en-us/windows/whats-new/extended-security-updates) | Prioritize Windows 11. Record exact Windows 10 support and runtime compatibility before advertising it. Test x64 and any separately offered ARM64 build on the intended architecture. |
| App updates | [Tauri updater](https://v2.tauri.app/plugin/updater/), [Electron autoUpdater](https://www.electronjs.org/docs/latest/api/auto-updater/) | Confirm the updater for the chosen installer. Check at startup and periodically, support a manual check, and let the user restart to apply a verified update. A missed check should leave the app usable. |
| Versioned GitHub distribution | [GitHub Releases](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases), [GitHub build attestations](https://docs.github.com/en/actions/how-tos/secure-your-work/use-artifact-attestations/use-artifact-attestations) | Run builds and checks for pushes. Publish installable versions and feeds only through a release workflow. Keep beta and stable separate with explicit feed routing and version rules. Record release notes, architecture, and optional build provenance. |
| Signing and platform trust | [Tauri Windows signing](https://v2.tauri.app/distribute/sign/windows/), [Windows SignTool](https://learn.microsoft.com/en-us/windows/win32/seccrypto/signtool), [Smart App Control](https://learn.microsoft.com/en-us/windows/apps/develop/smart-app-control/overview) | Windows code signing, updater signature verification, and build provenance serve different purposes. Plan key storage, renewal and recovery. Test prompts on fresh systems and verify both the installer and update artifacts. |
| Migration and recovery | [SQLite Backup API](https://sqlite.org/backup.html), [Tauri updater](https://v2.tauri.app/plugin/updater/) | Inspect backup/restore and an N-to-N+1 update on a populated installation. Define recovery after an interrupted download or failed migration. Treat downgrades as a separate case because an older app may not understand a newer database. |

**Candidate update flow.** Push → checks and Windows build → sign and publish a versioned beta release → installed beta checks its feed → validates and downloads → displays “Restart to update” → restarts and verifies the user's data. Release checks should cover fresh install, a populated upgrade, an offline launch, an invalid signature, an interrupted download, and an unavailable feed. Check that stable users stay on stable when beta versions are published.

## Prototype and beta evaluation

Use these as research and review scenarios before approving implementation scope:

1. **Compare the same day in TickTick, Sunsama, and Super Productivity.** Capture five tasks, leave two unscheduled, set one real deadline, book two work sessions, move an unfinished session, and review completed work. Count steps for common actions and note what happens when plans change.
2. **Compare learning capture in Notion, Readwise Reader, and Dayloom's proposed flow.** Save a YouTube tutorial, attach it to a study task, bookmark a timestamp, and find it a week later. Include blocked playback and a saved URL with no network.
3. **Compare light and dark mockups using real information density.** Include long tasks, a full calendar, overlapping sessions, empty views, and keyboard focus. Evaluate a low-effects version on a small screen.
4. **Define the first useful Windows beta around one full day.** Candidate scope is task capture and editing, projects, Today, built-in calendar and work sessions, basic habits, YouTube links and notes, local search, backup/export, and a tested installer/update path. Confirm recurrence, reminders, review and timer behavior before assigning them to a specific release.
5. **Prove risky technical assumptions early once implementation is approved.** Test packaged YouTube playback and its fallback, safe updates with existing data, the lower-end hardware budget, and a two-client sync experiment. Use the results to decide on a desktop stack and when to introduce hosted sync and mobile.

The main decisions still open for review are the desktop framework after benchmarking, the exact Windows support matrix, the first external calendar connector scope, the mobile sync approach, and the beta signing and release setup.
