# Phase 2 — Daily tracking workstream

Open a task and choose **Start focus**. The timer stays visible while switching views. It resumes from persisted state after reopening. Paused time is excluded. Time elapsed while the app is closed or the PC sleeps counts when the timer is running. Use **Review** to correct the recorded duration. A focus session is assigned to the local date on which it started. One session can record up to 24 hours.

In **Habits**, choose **Numeric goal** to track a quantity such as pages. A blank entry is unlogged and zero is a recorded value. **Review** compares scheduled task blocks and recorded focus time for each day. Standalone events are excluded from planned work totals. Daily reflections are stored locally and included in backups.

Phase 2 exports backup format 2 and reads existing format 1 backups. A Phase 1 copy should be retained before an upgrade if rollback is required. The Phase 1 app refuses to open the newer SQLite schema.

This workstream starts Phase 2. The rest of the private beta is tracked in [the implementation plan](implementation_plan.md), including recurrence, reminders, the expanded YouTube library, Groq BYOK, cloud sync, calendar import and update rehearsal.
