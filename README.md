# Semester OS Lite
### Smart Academic Time Management System

Semester OS Lite is a web-based academic time management application designed to help students organize tasks, manage events, plan study sessions, and synchronize their schedules. It combines task management, a weekly calendar, automated study planning, weather information, data backup, and Google Calendar integration in one interface.

## Project Information

| Detail | Information |
|---|---|
| Course | PED 379 — Web Programming |
| Assignment | Midterm 2 Project |
| Section | 05P |
| Student 1 | Nuraiym Mukhambetova |
| Student ID | 240116068 |
| Student 2 | Adil Seisagatov |
| Student ID | 240116058 |

## Features

### 1. Task Management
- Create tasks with a title, priority, deadline, and estimated duration.
- Edit and delete existing tasks.
- Track completed study time and remaining time.
- Add progress in minutes or mark a task as complete.
- Display tasks ordered by priority and deadline.
- Validate task information before saving.

### 2. Event Management
- Create, edit, and delete calendar events.
- Support two event types:
  - **Fixed events** — events with a fixed time.
  - **Flexible events** — events with an assigned priority.
- Detect overlapping events and display conflict warnings.
- Allow users to confirm saving an event despite a time conflict.
- Display event information in the application.

### 3. Recurring Events
- Create daily, weekly, monthly, and yearly recurring events.
- Configure custom recurrence intervals.
- Select specific weekdays for weekly recurrence.
- Set recurrence endings by date, occurrence count, or no end date.
- View upcoming recurring event occurrences.
- Edit or delete a single occurrence, the selected occurrence and following events, or the entire series.
- Validate recurrence settings, including the ending date.

### 4. Weekly Calendar
- View events and study blocks in a weekly calendar.
- Navigate to the previous week, current week, or next week.
- Display calendar event details.
- Identify overlapping events.
- View weather information alongside the calendar.

### 5. Smart Study Planner
- Generate a suggested study schedule based on tasks, priorities, deadlines, and available time.
- Display suggested study blocks and unscheduled tasks.
- Save generated plans.
- Clear the current plan.
- Manage saved schedule blocks.
- Replan an existing schedule when changes are needed.

### 6. Schedule Replanning
- Generate a preview before applying schedule changes.
- Compare preserved, added, and removed schedule blocks.
- Display tasks with remaining unscheduled work.
- Apply or cancel proposed changes.
- Check whether application data has changed since the preview was generated before applying it.

### 7. Weather Widget
- Display current-day weather information, including maximum and minimum temperatures and a weather description.
- Show weather icons based on weather conditions.
- Change the selected city.
- Save the selected city in application settings.
- Refresh calendar weather information after a successful weather request.

The default weather city is Almaty.

### 8. Calendar File Import and Export
- Export calendar events in **ICS** or **CSV** format.
- Filter exported events using a date range.
- Import calendar files in ICS or CSV format.
- Preview imported events before adding them.
- Select all events or choose individual events.
- Confirm or cancel the import.

### 9. Google Calendar Integration
- Connect and disconnect a Google account.
- Authenticate using Google Identity Services.
- Load available Google calendars.
- Import events from a selected Google calendar.
- Choose a 7-day, 30-day, or custom date range for importing.
- Preview events before importing.
- Select individual events or all events.
- Apply event type and priority to selected imported events.
- Export local events to a selected Google Calendar.
- Preview events before sending them.
- Select a date range for export.
- Optionally include study blocks in the export.
- Handle expired Google authorization sessions.

### 10. Data Backup and Restore
- Export application data as a JSON backup.
- Import a previously exported JSON backup.
- Display the result of the backup operation.
- Reload the application after a successful backup import.

### 11. Settings
Users can customize:
- Working start and end times.
- Preferred study start and end times.
- Study block duration.
- Break duration.
- Daily buffer time.

Settings are validated before saving. Users can also restore the default settings.

### 12. Clear Calendar
- Remove all calendar events and study blocks.
- Require confirmation before deleting data.
- Require the user to type `DELETE` to proceed.
- Preserve tasks and settings when clearing the calendar.

## Technologies Used

The uploaded source files demonstrate the use of:

- **HTML5** — semantic page structure, forms, dialogs, navigation, and input elements.
- **CSS3** — application styling through an external stylesheet.
- **JavaScript (ES Modules)** — application logic and modular code organization.
- **DOM Manipulation** — dynamic rendering of tasks, events, calendar information, and previews.
- **Browser APIs** — FormData, dialogs, file inputs, and browser confirmation prompts.
- **Google Identity Services** — Google account authentication.
- **Google Calendar Integration** — calendar import and export functionality.
- **Weather Integration** — weather information loaded through a separate JavaScript module.
- **JSON, CSV, and ICS** — data exchange and calendar file formats.

## Project Structure

The application uses a modular JavaScript structure. The following modules are imported by `app.js`:

```text
Semester-OS-Lite/
│
├── index.html
├── styles.css
├── app.js
│
└── js/
    ├── weather.js
    ├── planner.js
    ├── backup.js
    ├── backup-schema.js
    ├── state.js
    ├── validation.js
    ├── tasks.js
    ├── events.js
    ├── storage.js
    ├── recurrence.js
    ├── calendar.js
    ├── replanner.js
    ├── google-auth.js
    ├── google-calendar-import.js
    ├── google-calendar-export.js
    ├── google-calendar-api.js
    ├── calendare-file-format.js
    ├── data.js
    └── calendar-files.js
```

**Main application file — `app.js`:** Connects the modules, handles user interactions, validates forms, renders application data, and initializes integrations.

**HTML file — `index.html`:** Defines the application interface, including the dashboard, calendar, planner, task and event forms, settings, backup controls, and Google Calendar panels.

**CSS file — `styles.css`:** Contains the application's visual styling and layout.

**JavaScript modules — `js/`:** Separate application functionality into reusable modules for state management, tasks, events, recurrence, planning, validation, backup, weather, and calendar integrations.

## Installation and Setup

### Requirements
- A modern web browser.
- A local development server.
- The complete project folder, including `index.html`, `styles.css`, `app.js`, and all required files inside `js/`.

### Run Locally

1. Download or clone the project repository.
2. Open the project folder in Visual Studio Code.
3. Make sure all imported JavaScript modules are present in the `js/` directory.
4. Start a local development server, for example, using the VS Code Live Server extension.
5. Open `index.html` through the local server in your browser.

Because the application uses JavaScript ES modules, it should be served through a local HTTP server rather than opened directly as a `file://` page.

### Google Calendar Configuration

The application loads Google Identity Services from Google's client library and initializes authentication through the `google-auth.js` module.

To use Google Calendar features, configure the required Google authentication credentials and authorized origins according to the project's Google Cloud configuration.

The exact OAuth client ID, scopes, and Google API configuration should be documented from the project's `google-auth.js` file and Google Cloud Console settings.

### Weather Configuration

Weather information is loaded through the `fetchWeather()` function imported from `js/weather.js`.

The weather provider, endpoint, and any required configuration should be documented from that module.

## API Information

| Integration | Purpose |
|---|---|
| Google Identity Services | Google account authentication |
| Google Calendar | Importing and exporting calendar events |
| Weather service | Retrieving weather forecasts for the selected city |

The main application initializes Google authentication and the Google Calendar import/export modules separately. Weather requests are handled through the `fetchWeather(city)` function.

**Note:** The uploaded files do not include the implementation of the integration modules. Therefore, exact API endpoints, authentication scopes, request parameters, and credential names are not specified here.

## Validation and Error Handling

The application includes client-side validation and user feedback:

- Task and event forms are validated before submission.
- Validation errors are displayed next to the corresponding fields.
- Invalid fields receive an `aria-invalid` attribute.
- Recurrence settings are checked before an event is saved.
- Event conflicts require user confirmation.
- Storage failures are reported to the user.
- Import and export operations provide status messages.
- Google authentication errors and expired sessions are handled.
- Planner changes can be reviewed before being applied.

## Live Application and Repository

- **GitHub Repository:** [Insert GitHub repository link]
- **Live Application:** [Insert deployed application link]
- **Design Reference:** [Insert Canva design link]

## Group Contributions

| Group Member | Responsibilities |
|---|---|
| Nuraiym Mukhambetova | [Add actual individual contributions] |
| Adil Seisagatov | [Add actual individual contributions] |

Individual responsibilities should reflect the actual work completed by each group member and should be consistent with the GitHub commit history.

## AI Usage Disclosure

AI tools were used during the development process as supporting tools for programming assistance, debugging, code explanations, and documentation.

All AI-assisted suggestions were reviewed and adapted by the project members. The final implementation, testing, integration, and understanding of the submitted code remain the responsibility of the group.

**Add the exact AI tools used and describe the specific tasks for which each tool was used before submission.**

## Design 
https://www.figma.com/design/HNYLf8l0E0Qx7FwspNYDP0/Design?node-id=0-1&t=Qc6waQhqvW64X2ro-1

## Conclusion

Semester OS Lite provides an integrated academic scheduling environment. By combining task tracking, event management, recurring schedules, automated study planning, weather information, calendar file exchange, and Google Calendar integration, the application helps students organize their academic responsibilities and manage their study time more effectively.

---

**PED 379 — Web Programming | Midterm 2 Project**
