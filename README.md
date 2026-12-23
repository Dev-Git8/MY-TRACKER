# Daybook

Daybook is a browser planner with a Node account server. Visitors can explore sample data. Choose **Sign up** to create a blank personal planner with your email and a password of 12–128 characters. Choose **Log in** to return. The account button in the top right opens settings and logout.

## Getting started

- Install Node.js 22 or 24. Run `npm ci`, `npm run build`, then `npm start` from the project directory. Open [Daybook](http://localhost:4173/). Keep the server running while using the app. Opening the HTML file directly cannot authenticate users.
- For development, run `npm run dev` instead of `npm start`. Run only one process against the local database at a time.
- Choose a date to see just that day’s tasks. Search and status filters apply to that day. You can plan future tasks and click a task or habit name to edit or delete it.
- Future tasks unlock at local midnight on their scheduled day. They stay out of streaks and analytics until then. Moving a completed task into the future reopens it.
- Journal entries and mood check-ins are available for today and past dates in your local time zone. Any previously saved future entries appear when their date arrives.
- Use the arrows beside **Today** to switch days, weeks in Habits, or months in Calendar and Analytics.
- New planners use a light gray theme. Switch to dark mode with the moon button or the navigation menu. On narrow screens, open the menu in the upper left.
- Complete a task or check off a habit to extend your daily streak. The dashboard shows your current streak and all-time best. Hover or focus a square to see the number of completions, then select it to open that date. The heatmap includes the sample data until you clear it.
- Use **Journal** for mood check-ins and notes, and **Analytics** for the detailed activity graph.
- Add your name in **Settings** to personalize the greeting.
- On the Dashboard, hover over the cover or tap the image icon on mobile. Choose **Upload image** or drop a JPG, PNG or WebP file (up to 15 MB) onto the cover. Drag the preview or use the arrow keys, then choose **Save cover**. Use **Reposition** or **Restore default** to change it later.
- The browser resizes and converts the photo to JPEG before saving it. The cover and its position belong to your account and stay separate from planner backups. Restoring a planner backup leaves your cover unchanged.

Each day’s activity percentage counts completed tasks and habit check-ins divided by the tasks and active habits for that day. A day with no items shows zero. Monthly totals exclude future dates. Streaks stay active through today if you checked in yesterday.

## Planning and review

The dashboard shows the selected weekday. Select a date in the week strip, move by weeks with the arrows, or use the date picker to jump farther. On a phone, the bottom bar provides quick navigation and the center plus opens **Quick add**.

- Set a task time, priority, checklist and notes. A reminder appears inside Daybook when it is open on the day the task is due. Reminders do not send email or background notifications.
- Repeat a task daily, on weekdays, weekly or monthly through an end date up to 365 days ahead of the first task. Each occurrence can be edited separately. You can delete one occurrence or remove it and all later ones.
- In **Calendar**, use **Agenda** to see the month as a list. Use **Overdue** to bring unfinished work forward to today.
- Choose the weekdays and daily target for each habit. Partial counts are saved. Reaching the target counts as one completion, and scheduled days off do not break that habit’s streak.
- **Goals** can count completed tasks by category, completed habit days, focus minutes or written journal entries. Choose **Manual** to enter your own progress.
- Set a work or break timer in **Focus**. After a work session, choose **Log** to record the minutes. You can also enter minutes by hand. Focus logs do not extend your task and habit streak.
- Star journal entries, use writing prompts or search your history. Press Ctrl+K or Cmd+K to search tasks, habits, goals and journal entries across dates.
- Switch between weekly and monthly **Analytics** to compare progress and download daily totals as CSV. Reports exclude future dates and private journal text.

## Finance

Open **Finance → Add transaction** or tap **+ → Add expense** on a phone. Enter a single amount or a sum such as `120 + 45.50 - 10`. INR is the default. Each currency has its own transactions and budgets, with no exchange-rate conversion.

- Track expenses, refunds and income by date, category and payment method. The chart shows purchases before refunds. Spending and monthly budget usage subtract refunds on the date you record them.
- Set a monthly limit for all spending or for individual categories. Switch between day, week, month and year to review cash flow. Search and filter the list before exporting it to CSV.
- Plan future or recurring transactions up to a year at a time. Open **Planned** to confirm each occurrence on or after its date. Plans stay out of recorded totals until confirmed. Daybook does not connect to banks or make payments.
- Finance is private to your account and separate from streaks and productivity statistics. Account backups include transactions and budgets. Restoring a backup replaces all current data, including finance records.

## Storage

The local server stores accounts and planners in the embedded PostgreSQL database under `.daybook/db`. Keep that folder and `.daybook/signing-key` private. They are excluded from Git. Neither the preview nor a new account automatically reads old browser storage. Use **Settings → Restore from backup** to import an existing Daybook JSON file. Restoring replaces the current account’s entries and preferences. Exported files contain private entries in plain text.

Signed JWTs live in HttpOnly, SameSite=Lax cookies for seven days from login. HTTPS sites also use Secure and the __Host- cookie prefix. The server checks an active database session on each read and write. Logout revokes that session. Resetting a password invalidates all sessions for the account. The current planner has a 4 MiB request limit and concurrent writes from stale tabs are refused. Export any unsaved changes before reloading after a conflict.

## Email recovery

Copy `.env.example` to `.env.local` if needed. Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM` to your provider’s settings. Use an authorized sender email address without a display name and quote values that contain a # character. Port 465 uses implicit TLS and port 587 requires STARTTLS. Never put secrets in VITE_ variables. Run `npm run check:smtp` to verify the connection and login without sending a message, then restart the server.

Open **Log in → Forgot password?** to request a reset. Each new link replaces the previous one, expires after 30 minutes, and works only once. Sign in again after resetting. A missing mail configuration disables delivery and the form explains this. With SMTP connected, the same confirmation appears for registered and unknown addresses. Use a mailbox you control to verify delivery after connecting the provider. Signup does not require inbox verification.

## Hosting

For a public site, set `NODE_ENV=production` and supply these server-side environment variables through the host. Never publish the project directory or its private files as static content.

- `APP_ORIGIN` is the exact public HTTPS origin without a trailing slash, for example `https://planner.example.com`. Use one canonical hostname. This is the origin for reset emails and request validation.
- `DATABASE_URL` is a private PostgreSQL connection string with TLS. Use a dedicated database with permission to create tables. The server initializes the schema on first use.
- `JWT_SECRET` is a stable private random value shared across instances. Generate one with `node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"` in a private terminal. Rotating it ends existing sessions.
- Configure the five SMTP settings above. Use the same public origin when testing recovery. A localhost link only works on the machine serving Daybook.

Run the Node server behind HTTPS with the original Host header preserved. Set `HOST` and `PORT` for the platform if necessary. For Vercel the Vite build serves `dist` and `api/[action].js` handles the API. Keep the API and frontend on one origin. Production uses an external database, separate from the local preview.

## Tests

Run `npm test` for page and editor rendering, planning and reporting calculations, account isolation, expiry, revocation, origin checks, cookies, and recovery using an in-memory database and loopback SMTP inbox. Tests do not use real mail credentials.
