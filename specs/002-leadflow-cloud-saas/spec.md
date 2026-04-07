# Feature Specification: LeadFlow AI Cloud SaaS Platform

**Feature Branch**: `002-leadflow-cloud-saas`
**Created**: 2026-04-05
**Status**: Draft
**Input**: User description: "Full-stack SaaS transformation of LeadFlow AI from local-only app to multi-tenant cloud platform with API-based scraping, AI data pipeline, WhatsApp/email outreach, and subscription billing"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - User Registration and Authentication (Priority: P1)

A new user visits LeadFlow AI, creates an account with email/password or Google OAuth, and gains access to the authenticated dashboard. Returning users log in and are routed to their personalized workspace. All user data is isolated so no user can access another user's leads, jobs, or sessions.

**Why this priority**: Authentication is the foundation for multi-tenancy. Without it, no other feature can be securely delivered. Every subsequent feature depends on knowing who the user is and what plan they're on.

**Independent Test**: Can be fully tested by creating an account, logging in, viewing the dashboard, and verifying data isolation between two test accounts.

**Acceptance Scenarios**:

1. **Given** a visitor on the signup page, **When** they register with a valid email and password, **Then** they receive a verification email and upon verification are redirected to the dashboard with a free plan.
2. **Given** a visitor on the login page, **When** they click "Sign in with Google", **Then** they authenticate via Google OAuth and land on the dashboard.
3. **Given** an authenticated user, **When** they try to access another user's data via direct URL or API call, **Then** the system returns an authorization error and no data is exposed.
4. **Given** an unauthenticated visitor, **When** they try to access any protected page, **Then** they are redirected to the login page.

---

### User Story 2 - Lead Scraping via API (Priority: P1)

An authenticated user enters a business type (e.g., "Coffee Shops"), a location (e.g., "London, UK"), and a desired lead count (5-500). The system scrapes business data via a third-party API and displays results in a sortable, filterable data table. Users can export results to Excel.

**Why this priority**: Scraping is the core value proposition of the product. Users come to LeadFlow to find business leads. Without scraping, there is no data for any downstream feature (AI, outreach).

**Independent Test**: Can be fully tested by submitting a scrape request, waiting for completion, viewing results in the table, filtering/sorting, and downloading an Excel export.

**Acceptance Scenarios**:

1. **Given** a user on the scraper page, **When** they enter "Coffee Shops", "London, UK", 50 leads and click "Start Scraping", **Then** a scrape job is created with status "pending" that transitions to "scraping" and eventually "completed".
2. **Given** a completed scrape job, **When** the user views results, **Then** they see a data table with columns for name, address, phone, email, website, rating, review count, and category.
3. **Given** a completed scrape job, **When** the user clicks "Export to Excel", **Then** an Excel file downloads containing all scraped leads.
4. **Given** a user who has reached their plan's monthly lead limit, **When** they attempt to start a new scrape, **Then** the system rejects the request and displays a message indicating the limit has been reached with an option to upgrade.
5. **Given** a scrape job that encounters an external API error, **When** the job fails, **Then** the job status is set to "failed" with an error message, and the user is notified.

---

### User Story 3 - AI Data Cleaning (Priority: P2)

A user with scraped leads runs AI-powered cleaning to remove duplicates, fix phone number formats, validate emails, and flag or prioritize leads based on custom criteria. The user provides natural language instructions or uses pre-built quick action chips.

**Why this priority**: Cleaned data significantly improves outreach success rates. This is a high-value AI feature that differentiates the product, but it requires scraping data to exist first.

**Independent Test**: Can be fully tested by scraping leads, running AI cleaning with a specific prompt, and verifying the before/after changes in the data table.

**Acceptance Scenarios**:

1. **Given** a user viewing a completed scrape job, **When** they type "Remove duplicates and fix phone numbers to international format" and click "Run AI Cleaning", **Then** the system processes leads in batches and shows a before/after diff with color-coded changes.
2. **Given** AI cleaning results, **When** the user reviews the changes, **Then** they can accept all changes or undo all changes, reverting to the original data.
3. **Given** a user viewing cleaning options, **When** they click a quick action chip like "Remove duplicates", **Then** the system runs cleaning with that pre-built prompt without requiring manual typing.
4. **Given** a cleaning operation, **When** the AI processes leads, **Then** each lead is assigned a clean status (raw, cleaned, flagged, or removed) and a priority (high value, standard, or low priority).

---

### User Story 4 - AI Lead Research (Priority: P2)

A user researches a specific lead by clicking a research button. The system crawls the lead's website (if available), analyzes their data and reviews, and generates a research brief with business summary, strengths, pain points, potential decision maker, and a lead quality score.

**Why this priority**: Research enables hyper-personalized outreach, which dramatically improves conversion rates. It's a premium per-lead action that drives AI credit usage and monetization.

**Independent Test**: Can be fully tested by selecting a lead with a website, clicking "Research", and verifying the research card appears with summary, pain points, and quality score.

**Acceptance Scenarios**:

1. **Given** a lead with a website URL, **When** the user clicks "Research", **Then** the system crawls the website, analyzes data, and displays a research card with business summary, strengths, pain points, decision maker (if found), and quality score (1-10).
2. **Given** a lead without a website URL, **When** the user clicks "Research", **Then** the system still generates a research brief based on available data (name, rating, reviews, category) without website crawl data.
3. **Given** a user who has exhausted their AI credits for the billing cycle, **When** they attempt to research a lead, **Then** the system rejects the request and shows remaining credit count with an upgrade option.
4. **Given** a previously researched lead, **When** the user views that lead, **Then** the research results are displayed from the saved data without requiring a new API call.

---

### User Story 5 - AI Message Crafting (Priority: P2)

A user crafts personalized outreach messages using AI. In single mode, they craft a message for one specific lead. In bulk mode, they generate unique messages for all leads in a scrape job. Messages can be crafted for WhatsApp, email, or both channels.

**Why this priority**: Message crafting is the bridge between data collection and outreach. It transforms raw leads into actionable outreach-ready contacts with personalized messaging.

**Independent Test**: Can be fully tested by selecting a lead, crafting a single message, then running bulk crafting for a job and verifying each lead gets a unique message.

**Acceptance Scenarios**:

1. **Given** a lead with data (and optionally research), **When** the user clicks "Craft" and provides a prompt like "Offer web design services", **Then** the system generates a personalized WhatsApp message and/or email (subject + body) referencing specific lead details.
2. **Given** a user in bulk craft mode, **When** they write a value proposition prompt and click "Preview 3 Samples", **Then** the system generates sample messages for 3 random leads displayed side-by-side without saving.
3. **Given** a user who approves bulk preview, **When** they click "Generate for All", **Then** the system generates a unique message for each lead (not template-based variable substitution) with a progress bar showing completion.
4. **Given** a lead with completed research, **When** crafting a message for that lead, **Then** the message references specific pain points, review insights, or decision maker names from the research.
5. **Given** crafted messages, **When** the user reviews them, **Then** they can edit any message manually before approving it for send.

---

### User Story 6 - WhatsApp Outreach (Priority: P3)

A user connects their personal WhatsApp or WhatsApp Business App by scanning a QR code. Once connected, they can verify which leads have WhatsApp, send individual messages, or bulk send to all eligible leads with safety controls (delays, daily limits, typing indicators).

**Why this priority**: WhatsApp outreach is a key differentiator and revenue driver, but it requires all upstream features (scraping, cleaning, crafting) to be in place for maximum value.

**Independent Test**: Can be fully tested by scanning a QR code, verifying connection, checking lead WhatsApp status, sending a single message, and running a small bulk send.

**Acceptance Scenarios**:

1. **Given** a user on the WhatsApp settings page, **When** they initiate connection and scan the displayed QR code with their phone, **Then** the status changes to "Connected" with their phone number displayed.
2. **Given** a connected WhatsApp session, **When** the user runs phone number verification on a scrape job, **Then** each lead is marked as having or not having WhatsApp, and the user sees a count like "142 of 200 leads have WhatsApp".
3. **Given** a lead with a crafted message and WhatsApp, **When** the user clicks "Send", **Then** the message is sent via WhatsApp and the status updates to "sent".
4. **Given** a user initiating bulk send, **When** the send starts, **Then** messages are sent with random 30-90 second delays between them, with a progress panel showing current lead, sent/total count, and pause/stop controls.
5. **Given** a user reaching 80% of their daily send limit, **When** the next message is about to be sent, **Then** the system displays a warning. At 100% the system stops sending automatically.
6. **Given** a WhatsApp session that disconnects during bulk send, **When** the disconnection is detected, **Then** the bulk send auto-pauses and the user is notified.

---

### User Story 7 - Cold Email Outreach (Priority: P3)

A user connects their email sending service (via API key or SMTP credentials), creates email campaigns targeting leads from a scrape job, and sends personalized emails with configurable send speed and daily limits. Campaign analytics track delivery, opens, replies, and bounces.

**Why this priority**: Email outreach complements WhatsApp and broadens the outreach surface. It provides an alternative channel for leads without WhatsApp or for more formal B2B outreach.

**Independent Test**: Can be fully tested by connecting an email account, creating a campaign, sending test emails, and verifying delivery tracking.

**Acceptance Scenarios**:

1. **Given** a user on the email settings page, **When** they enter their email API key and click "Verify", **Then** the system sends a test email and marks the account as verified.
2. **Given** a verified email account, **When** the user creates a campaign by selecting a scrape job, configuring subject/body (or using AI-crafted messages), and setting send speed, **Then** the campaign is created in "draft" status.
3. **Given** a draft campaign, **When** the user clicks "Start Campaign", **Then** emails are sent at the configured speed with a live dashboard showing sent, delivered, opened, replied, and bounced counts.
4. **Given** an active campaign, **When** the user clicks "Pause", **Then** sending stops and can be resumed later from where it left off.
5. **Given** a sent email, **When** the recipient opens the email, **Then** the open is tracked and reflected in campaign analytics.

---

### User Story 8 - Subscription Billing and Plan Management (Priority: P3)

A user on the free plan can upgrade to a paid plan (Starter, Growth, or Agency) via a secure checkout flow. Plan limits are enforced across all features (leads, AI credits, WhatsApp messages, email sends). Usage resets each billing cycle.

**Why this priority**: Billing enables monetization, but the product must deliver value first. Users need to experience the free tier before upgrading.

**Independent Test**: Can be fully tested by upgrading a plan via checkout, verifying increased limits, using resources up to the new limit, and verifying enforcement.

**Acceptance Scenarios**:

1. **Given** a free-tier user, **When** they click "Upgrade" on the billing page and select "Starter", **Then** they are redirected to a secure checkout page, and upon successful payment, their plan is upgraded immediately.
2. **Given** a user on any plan, **When** they view the billing/settings page, **Then** they see their current plan, usage meters for each resource (leads, AI credits, WhatsApp messages, email sends), and cycle reset date.
3. **Given** a user who exceeds a plan limit, **When** they attempt to use that resource, **Then** the system blocks the action with a clear message showing current usage, limit, and an upgrade option.
4. **Given** a subscription that renews, **When** the billing cycle resets, **Then** all usage counters are reset to zero.
5. **Given** a user who cancels their subscription, **When** the current billing period ends, **Then** they are downgraded to the free plan with lower limits, but their existing data is preserved.

---

### User Story 9 - Dashboard and Navigation (Priority: P2)

An authenticated user sees a persistent navigation bar across all pages with links to Scraper, AI Studio, WhatsApp, Email, and Settings. The dashboard overview shows plan usage meters, recent scrape jobs, active campaigns, and quick action buttons.

**Why this priority**: Navigation and dashboard provide the information architecture that ties all features together. Without a coherent navigation experience, users cannot efficiently access features.

**Independent Test**: Can be fully tested by logging in and verifying navigation links, dashboard widgets load correctly, and usage meters reflect actual data.

**Acceptance Scenarios**:

1. **Given** an authenticated user, **When** they view any page, **Then** a persistent navigation bar is visible with links to all major sections.
2. **Given** a user on the dashboard, **When** the page loads, **Then** they see usage meters for leads, AI credits, WhatsApp messages, and email sends as visual progress indicators.
3. **Given** a user on the dashboard, **When** they click a quick action button like "New Scrape", **Then** they are navigated to the corresponding feature page.

---

### Edge Cases

- What happens when a scrape job returns zero results? The system should mark the job as "completed" with 0 results and notify the user that no businesses were found for the given query.
- What happens when the external scraping API is temporarily unavailable? The job should be marked as "failed" with a descriptive error and the user should be able to retry.
- What happens when a user's WhatsApp session expires overnight? The system should detect the disconnection, update session status, and prompt the user to reconnect on next visit.
- What happens when a user tries to send a WhatsApp message to an invalid phone number? The message should be marked as "failed" with reason, and the bulk send should continue to the next lead.
- What happens when an email bounces? The lead's email outreach status should be updated to "bounced" and the bounce count incremented in campaign analytics.
- What happens when a user attempts to connect more WhatsApp/email accounts than their plan allows? The system should block the connection attempt and show the plan limit with an upgrade option.
- What happens when AI cleaning or crafting exceeds the batch processing window? The system should process in manageable batches and resume from where it left off if interrupted.
- What happens when two users scrape the same query and location? Each user gets their own independent copy of leads scoped to their account.
- What happens during a Stripe webhook failure? The system should retry processing and maintain eventual consistency between subscription state and internal plan state.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST authenticate users via email/password and third-party OAuth, creating a user profile with a default free plan on first registration.
- **FR-002**: System MUST enforce data isolation so that every user can only access their own leads, scrape jobs, sessions, and campaigns.
- **FR-003**: System MUST allow users to initiate lead scraping by specifying a business type, location, and desired count (5-500), with results stored per-user.
- **FR-004**: System MUST poll or await scraping results from the external API and display progress to the user (pending, scraping, completed, failed).
- **FR-005**: System MUST display scraped leads in a sortable and filterable data table with columns for name, address, phone, email, website, rating, review count, and category.
- **FR-006**: System MUST allow users to export scraped leads to an Excel file.
- **FR-007**: System MUST provide AI data cleaning that accepts natural language prompts and processes leads in batches, returning structured actions (keep, update, flag, remove) per lead.
- **FR-008**: System MUST provide pre-built quick action prompts for common cleaning tasks (remove duplicates, fix phone formats, validate emails, remove leads with no contact info, flag low-rated businesses).
- **FR-009**: System MUST show before/after diffs for AI cleaning with color-coded indicators and allow the user to accept or undo all changes.
- **FR-010**: System MUST support per-lead AI research that generates a business summary, strengths, pain points, potential decision maker, and quality score (1-10).
- **FR-011**: System MUST crawl a lead's website (when available) as part of research to enrich the research brief.
- **FR-012**: System MUST support AI message crafting in single-lead mode (one personalized message) and bulk mode (unique message per lead across the entire job).
- **FR-013**: System MUST generate truly unique messages per lead in bulk mode, not template-based variable substitution, to avoid spam detection patterns.
- **FR-014**: System MUST allow users to preview 3 sample messages before committing to bulk generation.
- **FR-015**: System MUST support crafting messages for WhatsApp only, email only, or both channels.
- **FR-016**: System MUST allow users to connect their personal WhatsApp by scanning a QR code, with persistent sessions that survive page reloads.
- **FR-017**: System MUST verify which phone numbers have WhatsApp before allowing send operations.
- **FR-018**: System MUST send WhatsApp messages with configurable delays (minimum 30 seconds between messages) and human-like typing indicators.
- **FR-019**: System MUST enforce daily WhatsApp send limits (default 50, configurable up to plan maximum) with warnings at 80% usage.
- **FR-020**: System MUST auto-pause WhatsApp bulk sends if the session disconnects.
- **FR-021**: System MUST provide real-time bulk send progress with pause and stop controls.
- **FR-022**: System MUST allow users to connect email sending accounts with verification via test email.
- **FR-023**: System MUST support email campaigns with configurable send speed (1 email per 30-120 seconds) and daily limits.
- **FR-024**: System MUST track email delivery events: sent, delivered, opened, replied, and bounced.
- **FR-025**: System MUST support subscription billing with four tiers (Free, Starter, Growth, Agency) via Stripe Checkout and Stripe Billing for recurring subscriptions.
- **FR-026**: System MUST enforce plan-specific limits on leads/month, AI credits/month, WhatsApp messages/month, email sends/month, and connected accounts. Free tier limit: 50 leads/month (other tier limits to be defined during planning).
- **FR-027**: System MUST reset all usage counters when a subscription billing cycle renews.
- **FR-028**: System MUST provide a dashboard with plan usage meters, recent scrape jobs, active campaign statuses, and quick action navigation.
- **FR-029**: System MUST provide persistent navigation across all authenticated pages.
- **FR-030**: Free-tier users MUST NOT be able to bulk send via WhatsApp or run email campaigns; they may view manual send links (e.g., wa.me links) instead.

### Key Entities

- **User Profile**: Represents an authenticated user with their plan tier, usage counters per billing cycle, and payment information. Related to all other entities via ownership.
- **Scrape Job**: Represents a single scraping request with query parameters, status lifecycle (pending, scraping, completed, failed), and result count. Owned by a user.
- **Lead**: Represents a single business contact scraped from a job. Contains raw scraped data, AI cleaning fields (status, priority, formatted phone, email validity, duplicate flag), AI research fields (summary, pain points, decision maker, quality score), crafted messages (WhatsApp, email subject/body), and outreach status for each channel.
- **WhatsApp Session**: Represents a connected WhatsApp account with authentication state, connection status, daily send counter, and last active timestamp. Owned by a user.
- **Email Account**: Represents a connected email sending account with credentials, verification status, and daily send counter. Owned by a user.
- **Email Campaign**: Represents a bulk email outreach campaign targeting leads from a scrape job, with configuration (speed, daily limit), lifecycle status (draft, sending, paused, completed), and aggregate analytics (sent, opened, replied, bounced counts).
- **AI Operation Log**: Records each AI operation (clean, research, craft) for usage tracking and billing, including the model used and token counts.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: New users can register and reach the dashboard within 2 minutes of starting the signup process.
- **SC-002**: A scrape job for 200 leads completes and displays results within 5 minutes of submission.
- **SC-003**: AI cleaning of 200 leads completes within 2 minutes, with a visible before/after diff for every modified lead.
- **SC-004**: AI research for a single lead returns a complete brief within 30 seconds.
- **SC-005**: Bulk message crafting for 200 leads generates 200 unique messages (no two messages share more than 30% identical phrasing) within 5 minutes.
- **SC-006**: WhatsApp QR code connection completes in under 30 seconds from code display to "Connected" status.
- **SC-007**: Bulk WhatsApp send of 50 messages completes without triggering account restrictions, with delivery confirmation for at least 90% of messages sent to valid WhatsApp numbers.
- **SC-008**: Email campaign analytics reflect delivery events (opens, bounces) within 5 minutes of the event occurring.
- **SC-009**: Plan limit enforcement blocks 100% of over-limit requests with a clear upgrade path shown to the user.
- **SC-010**: Data isolation is absolute: no user can access, view, or modify another user's data under any circumstances.
- **SC-011**: Users can navigate between any two major sections (Scraper, AI Studio, WhatsApp, Email, Settings) in a single click.
- **SC-012**: The system supports at least 100 concurrent authenticated users without performance degradation.

## Clarifications

### Session 2026-04-05

- Q: Which cloud database should the platform use? → A: PostgreSQL via managed service (Supabase, Neon, or Railway)
- Q: Which external scraping API should be used for lead data? → A: Apify (Google Maps scraping actors)
- Q: Which AI/LLM provider should power the AI features? → A: Anthropic Claude (Sonnet for fast tasks like cleaning/crafting, Opus for research/complex)
- Q: Which payment processor should handle subscription billing? → A: Stripe (Checkout + Billing for subscriptions)
- Q: What should the monthly lead scraping limit be for the Free tier? → A: 50 leads/month

## Assumptions

- The cloud database is PostgreSQL via a managed service (Supabase, Neon, or Railway), replacing the local SQLite database used in the original app.
- The landing page at `/` is a separate concern (already built with Firebase waitlist) and is not part of this specification.
- "Personal WhatsApp" and "WhatsApp Business App (free version)" are the only supported WhatsApp types; Meta-verified WhatsApp Business API is out of scope.
- AI features are powered by Anthropic Claude: Claude Sonnet for fast tasks (cleaning, short message crafting) and Claude Opus for complex tasks (lead research, long-form email generation).
- Lead scraping uses the Apify platform (Google Maps scraping actors) as the external data source, with async polling for job completion.
- Website crawling for lead research is done via a third-party service, not by the application itself.
- WhatsApp delivery status tracking (delivered, read) is best-effort and depends on external events that may not always be received.
- Email open tracking relies on a tracking pixel, which may be blocked by some email clients; open rates are approximate.
- The application does not handle email warmup; users are expected to use established sending accounts.
- Team/organization accounts with shared data access are out of scope for this version.
- SMS, LinkedIn, and other outreach channels are out of scope.
- The application serves English-speaking users only; multi-language support is out of scope.
- Mobile app is out of scope; the application is web-only but should be responsive.
