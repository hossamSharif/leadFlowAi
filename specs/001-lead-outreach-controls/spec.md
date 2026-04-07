# Feature Specification: Lead Outreach Controls

**Feature Branch**: `001-lead-outreach-controls`
**Created**: 2026-03-03
**Status**: Draft
**Input**: User description: "Add user-controlled lead count, WhatsApp messaging outreach dashboard, and lead table enhancements to the Google Maps lead scraper"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Control Number of Leads to Scrape (Priority: P1)

As a lead scraper user, I want to specify how many leads to extract so that I get exactly the volume I need without wasting time scraping too many or too few results.

Currently, scraping returns an unpredictable number of results (20-120) depending on what Google Maps loads. The user has no control over volume. This enhancement lets users set a target number between 5 and 500 leads per scraping job.

**Why this priority**: This is the foundational enhancement that directly improves the core scraping workflow. Every user needs predictable lead volumes before outreach makes sense.

**Independent Test**: Can be fully tested by starting a scrape with a target of 10 leads and verifying the scraper stops at 10. Delivers immediate value by giving users volume control.

**Acceptance Scenarios**:

1. **Given** the user is on the scraper dashboard, **When** they view the search form, **Then** they see a "Number of Leads" input field with a default value of 50, minimum of 5, and maximum of 500.
2. **Given** the user sets the lead count to 25, **When** they start a scraping job, **Then** the scraper stops extracting once 25 leads have been collected.
3. **Given** the user sets the lead count to 200 but only 80 results exist for the query, **When** the scrape completes, **Then** the job finishes with 80 results and marks as completed (not failed).
4. **Given** a scraping job is in progress, **When** the user views the progress indicator, **Then** the progress percentage is calculated based on the target lead count as the denominator.
5. **Given** the user enters a value below 5 or above 500, **When** they attempt to start the scrape, **Then** the system prevents submission and shows a validation message.

---

### User Story 2 - Send WhatsApp Messages to Leads (Priority: P2)

As a lead scraper user, I want a dedicated outreach dashboard where I can send personalized WhatsApp messages to my scraped leads, track which leads I've contacted, and manage my daily sending pace.

The outreach page provides a two-column layout: a narrower message editor sidebar on the left and a wider leads list on the right. Users compose a message template with variable placeholders (e.g., `{name}`, `{business}`), select a completed scraping job, and then send personalized messages to individual leads by opening WhatsApp with each message pre-filled. The system tracks outreach status per lead and enforces a daily send counter to help users stay within safe sending limits.

**Why this priority**: This is the highest-value new feature, transforming the scraper from a data extraction tool into a lead outreach tool. However, it depends on having leads already scraped (P1).

**Independent Test**: Can be tested by navigating to the outreach page, selecting an existing job, composing a message, and clicking send on a lead. Verify WhatsApp opens with the personalized message and the lead is marked as sent.

**Acceptance Scenarios**:

1. **Given** the user navigates to the outreach page, **When** the page loads, **Then** they see a two-column layout with a narrower message editor sidebar on the left and a wider leads list on the right.
2. **Given** the user is on the outreach page, **When** they view the message editor, **Then** they see a text area with right-to-left text direction (Arabic-friendly) containing a default marketing message template with `{name}` and `{business}` placeholders.
3. **Given** completed scraping jobs exist, **When** the user opens the job selector dropdown, **Then** they see all completed jobs listed with format: "{query} in {location} - {total results} leads - {date}".
4. **Given** a job is selected, **When** the leads load, **Then** each lead card displays: business name, phone number, neighborhood/city, rating, review count, and action buttons (Send, No WhatsApp, Skip).
5. **Given** a lead has a phone number, **When** the user clicks "Send" on that lead, **Then** the system replaces `{name}` and `{business}` in the message template, opens a WhatsApp link in a new tab with the personalized message, marks the lead as "sent", increments the daily counter, and copies the message to clipboard as fallback.
6. **Given** a lead is marked as "sent", **When** the user views that lead card, **Then** it shows a green "Sent" badge instead of action buttons.
7. **Given** the user clicks "No WhatsApp" on a lead, **When** the action completes, **Then** the lead is marked accordingly, the card is grayed out, and an undo button appears.
8. **Given** the user clicks "Skip" on a lead, **When** the action completes, **Then** the lead is marked as skipped and an undo button appears.
9. **Given** the daily send counter reaches 30, **When** the user views the counter, **Then** a warning banner is displayed indicating they are approaching the daily limit of 40.
10. **Given** the daily send counter reaches 40, **When** the user attempts to send another message, **Then** the system displays a persistent warning banner that the daily limit has been reached but the Send buttons remain fully functional (warn-only, not a hard block).
11. **Given** a new calendar day begins, **When** the user opens the outreach page, **Then** the daily send counter automatically resets to 0.
12. **Given** leads are loaded, **When** the user uses the search input, **Then** leads are filtered by name or address containing the search term.
13. **Given** leads are loaded, **When** the user clicks a filter button (All/Pending/Sent/Skipped/No WhatsApp), **Then** only leads matching that outreach status are displayed.

---

### User Story 3 - View and Update Outreach Status in Lead Table (Priority: P3)

As a lead scraper user, I want to see outreach status and WhatsApp quick-links directly in the results table on the scraper dashboard so I can quickly assess lead status and initiate contact without switching to the outreach page.

**Why this priority**: This is a convenience enhancement to the existing dashboard. It adds visibility into outreach status but the core outreach workflow is handled by P2.

**Independent Test**: Can be tested by viewing a job's results table on the dashboard and verifying WhatsApp links and status badges appear. Click a status badge to cycle through statuses and confirm it persists.

**Acceptance Scenarios**:

1. **Given** the user views a job's results table, **When** the table renders, **Then** it includes a "WhatsApp" column with a green WhatsApp icon/button for leads that have a phone number, and a gray dash for leads without a phone number.
2. **Given** a lead has a phone number, **When** the user clicks the WhatsApp icon in the table, **Then** a basic WhatsApp link (without pre-filled message) opens in a new tab.
3. **Given** the user views a job's results table, **When** the table renders, **Then** it includes a "Status" column showing the outreach status with colored indicators: gray for pending, green for sent, yellow for skipped, red for no WhatsApp.
4. **Given** a lead has a status badge in the table, **When** the user clicks the status badge, **Then** a dropdown or status cycler appears allowing them to change the outreach status directly.
5. **Given** the user changes a lead's status in the table, **When** the change is confirmed, **Then** the new status is saved and the badge updates immediately.

---

### User Story 4 - Navigate Between Scraper and Outreach (Priority: P1)

As a user, I want persistent navigation between the scraper dashboard and the outreach dashboard so I can easily switch between scraping leads and contacting them.

**Why this priority**: Navigation is essential infrastructure that both the scraper and outreach pages depend on.

**Independent Test**: Can be tested by clicking navigation links and verifying both pages load correctly and the current page is indicated in the navigation.

**Acceptance Scenarios**:

1. **Given** the user is on any page, **When** they view the top of the page, **Then** they see a persistent navigation bar with links to "Scraper" and "Outreach".
2. **Given** the user is on the scraper page, **When** they click the "Outreach" navigation link, **Then** they are taken to the outreach dashboard.
3. **Given** the user is on the outreach page, **When** they click the "Scraper" navigation link, **Then** they are taken to the scraper dashboard.
4. **Given** the user is on a page, **When** they view the navigation bar, **Then** the current page's link is visually highlighted.

---

### User Story 5 - Export Outreach Progress (Priority: P3)

As a user, I want to export my leads with their outreach status to a spreadsheet so I can share progress with my team or keep offline records.

**Why this priority**: Export is a convenience feature that builds on P2 outreach tracking.

**Independent Test**: Can be tested by clicking "Export Progress" on the outreach page and verifying the downloaded spreadsheet includes outreach status columns.

**Acceptance Scenarios**:

1. **Given** the user is on the outreach page with a job selected, **When** they click "Export Progress", **Then** an Excel file is downloaded containing all leads for that job with their outreach status, contact details, and message sent timestamps.
2. **Given** the exported file is opened, **When** the user reviews the columns, **Then** it includes: business name, phone, address, rating, reviews, outreach status, and message sent date.

---

### Edge Cases

- What happens when a lead has no phone number and the user tries to send a WhatsApp message? The send button should be disabled or hidden, and the lead should be visually distinct.
- What happens when the user's browser blocks the WhatsApp popup? The message is also copied to clipboard as a fallback, and the lead is still marked as sent.
- What happens when the daily counter data is corrupted or cleared? The counter resets to 0 for the current day.
- What happens when a scraping job returns 0 results? The outreach page shows an empty state message indicating no leads were found for this job.
- What happens when the user selects a job that is still in progress? Only completed jobs should appear in the outreach job selector dropdown.
- What happens when two browser tabs are open on the outreach page? Daily counter should be read fresh on each action, so both tabs reflect the latest count.
- What happens when the user undoes a "sent" status? The lead reverts to "pending" status and the daily counter is NOT decremented (conservative approach to avoid gaming the safety limit).

## Requirements *(mandatory)*

### Functional Requirements

**Lead Count Control**

- **FR-001**: System MUST allow users to specify a target number of leads (5-500) before starting a scraping job, with a default of 50.
- **FR-002**: System MUST stop the scraping process once the target number of leads has been collected or all available results are exhausted, whichever comes first. The scraper MUST attempt additional scrolling/pagination to reach the target count before concluding that results are exhausted.
- **FR-003**: System MUST display scraping progress as a percentage of the target lead count.
- **FR-004**: System MUST display helper text explaining that searches beyond ~120 leads may require sub-searches.

**Outreach Dashboard**

- **FR-005**: System MUST provide a dedicated outreach page accessible via persistent navigation.
- **FR-006**: System MUST display a message template editor that supports right-to-left text input and variable placeholders (`{name}`, `{business}`).
- **FR-007**: System MUST allow users to select from completed scraping jobs to load leads for outreach.
- **FR-008**: System MUST display each lead as a card showing business name, phone, location, rating, review count, and action buttons.
- **FR-009**: System MUST open WhatsApp with the personalized message pre-filled when the user clicks "Send" on a lead. Phone numbers are passed as-is from the scrape data without format conversion.
- **FR-010**: System MUST track outreach status per lead with four states: pending, sent, skipped, and no-WhatsApp.
- **FR-011**: System MUST persist outreach status changes immediately.
- **FR-012**: System MUST provide an undo action for skipped and no-WhatsApp leads, reverting them to pending.
- **FR-013**: System MUST copy the personalized message to clipboard when sending, as a fallback mechanism.

**Daily Send Counter**

- **FR-014**: System MUST track the number of WhatsApp messages sent per calendar day, with a guideline limit of 40. Enforcement is warn-only: a persistent warning banner appears at 40 sends but Send buttons remain fully functional.
- **FR-015**: System MUST display a progress indicator showing current sends vs. the daily limit (e.g., "15 / 40").
- **FR-016**: System MUST show a warning when the daily count reaches 30 (75% of limit).
- **FR-017**: System MUST automatically reset the daily counter when a new calendar day begins.
- **FR-018**: System MUST provide a manual "Reset Counter" button.

**Filtering and Search**

- **FR-019**: System MUST allow users to filter leads by outreach status: All, Pending, Sent, Skipped, No WhatsApp.
- **FR-020**: System MUST allow users to search leads by name or address.
- **FR-021**: System MUST display summary statistics: total leads, sent count, remaining count, skipped count, and no-WhatsApp count.

**Lead Table Enhancements**

- **FR-022**: System MUST display a WhatsApp quick-link column in the results table for leads with phone numbers.
- **FR-023**: System MUST display an outreach status column in the results table with color-coded indicators.
- **FR-024**: System MUST allow users to change a lead's outreach status directly from the results table.

**Navigation**

- **FR-025**: System MUST provide persistent navigation between the scraper dashboard and outreach page.
- **FR-026**: System MUST visually indicate the currently active page in the navigation.

**Export**

- **FR-027**: System MUST support exporting leads with outreach status columns to a spreadsheet file.

### Key Entities

- **Job**: Represents a scraping session. Contains query terms, location, status, result count, target lead count, and timestamps. A job has many leads.
- **Lead**: Represents a business found via scraping. Contains business name, address, phone, website, email, rating, review count, category, location details, map reference, and opening hours. Belongs to one job. Has an outreach status (pending/sent/skipped/no-WhatsApp), WhatsApp availability flag, and message sent timestamp.
- **Daily Send Counter**: A per-day counter tracking how many WhatsApp messages have been initiated. Retained locally on the user's device. Resets each calendar day.
- **Message Template**: A user-editable text template with variable placeholders for personalization. Supports right-to-left text for Arabic content. Persisted to local storage so user edits survive browser restarts; a single global template shared across all jobs.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Users can set their desired lead count and receive exactly that number (or fewer if unavailable) in 100% of scraping jobs.
- **SC-002**: Users can send a personalized WhatsApp message to a lead in under 10 seconds (2 clicks: select job, click send).
- **SC-003**: 100% of outreach status changes persist across page refreshes and browser sessions.
- **SC-004**: Users can filter and find a specific lead from a list of 500 in under 5 seconds using search or status filters.
- **SC-005**: Daily send counter accurately tracks sends across browser sessions within the same calendar day with 100% accuracy.
- **SC-006**: Users can navigate between scraper and outreach pages in a single click.
- **SC-007**: Outreach page loads and displays leads for a selected job within 2 seconds for jobs with up to 500 leads.
- **SC-008**: Export file includes all lead data plus outreach status for 100% of leads in the selected job.

## Assumptions

- WhatsApp messaging opens the WhatsApp application with a pre-filled message — this is not automated sending and requires the user to have WhatsApp installed on their device.
- The daily send limit of 40 is a safety guideline to avoid WhatsApp account restrictions; it is enforced as a warning-based guideline, not a hard block.
- The default message template is in Arabic, reflecting the primary user base for this tool.
- The outreach page layout is left-to-right overall, but the message text area supports right-to-left input for Arabic content.
- Only completed scraping jobs appear in the outreach job selector (not pending or failed jobs).
- Undoing a "sent" status does not decrement the daily counter, as the WhatsApp link was already opened.
- The helper text about sub-searches for >120 leads is informational only; the current implementation scope does not include automatic sub-search splitting.
- This is a single-user, local-only application with no authentication requirements.
- The daily send counter is stored locally on the user's device since it is session-scoped data that doesn't need centralized persistence.

## Clarifications

### Session 2026-03-04

- Q: Should the daily send limit of 40 be a hard block, soft-block with override, or warn-only? → A: Warn-only — persistent warning banner after 40 sends, Send buttons remain fully functional.
- Q: Should the message template persist across browser sessions or reset to default on page load? → A: Persist to local storage — user edits survive browser restarts, single global template shared across all jobs.
- Q: How should phone numbers be formatted for WhatsApp links (auto-format, as-is, or configurable country code)? → A: As-is — pass scraped phone numbers directly to WhatsApp URLs without modification.
- Q: For targets above ~120 leads, should the scraper stop with what's available or attempt more scrolling/pagination? → A: Retry with scroll — attempt additional scrolling/pagination to reach the target before giving up.

## Out of Scope

- Automated WhatsApp message sending (no WhatsApp Business API integration)
- Multi-user support or authentication
- Automatic sub-search splitting for lead counts exceeding ~120
- WhatsApp message delivery confirmation or read receipt tracking
- Message scheduling or delayed sending
- Contact list import/export (beyond the existing Excel export)
- SMS or email outreach channels
