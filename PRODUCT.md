# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Individuals planning personal recurring tasks, primarily on phones, using Bikram Sambat (BS) dates.

## Product Purpose

MitiTask helps people plan and complete recurring tasks using calendar dates. Success means users can quickly see what is due, understand the BS date and its Gregorian equivalent, and reliably keep up with the tasks they choose.

## Positioning

BS calendar recurrence is a first-class planning mechanism rather than an afterthought or a secondary date label.

## Operating Context

People use MitiTask as a responsive web app on phones and desktop. The product combines a calendar, recurring task management, and optional Google Calendar integration.

## Capabilities and Constraints

- Users can create, update, complete, and delete one-time, weekly, monthly, and yearly tasks.
- The existing recurrence engine and calendar use BS dates and show Gregorian equivalents.
- Users can view a BS month calendar and optionally import Google Calendar events; imported events are read-only. MitiTask task events can be synced to a selected writable Google calendar.
- Google Calendar integration is optional and separate from MitiTask sign-in.
- The user requested support for both BS and Gregorian date systems on a per-task basis. Settings should choose the default date system for new tasks; calendar views should support switching systems.
- The user requested a Settings choice for the app's opening page (Tasks or Calendar).
- The redesign should cover the public home, authentication, signed-in workspace, calendar, tasks, and settings.
- Preserve accessibility, responsive behavior, the existing MitiTask name and logo, and the product's date/recurrence meaning.

## Brand Commitments

The user wants familiar Google Calendar navigation and interaction patterns while retaining MitiTask's identity. Do not use Google's logo or claim that MitiTask is a Google product.

## Evidence on Hand

- Product requirements: `docs/SRS.md` (local-only).
- Existing implementation: `src/app/`, `src/components/`, and `convex/`.
- MitiTask logo assets: `public/icon.svg` and light-mode app icons in `public/icon-light.svg`, `public/icon-light-192.png`, and `public/icon-light-512.png`.
- No user testimonials, usage analytics, or verified customer claims are supplied; do not invent them.

## Product Principles

- Keep recurring dates understandable in either supported calendar system.
- Make the next action and next due date easy to find, especially on a phone.
- Let people plan privately; do not imply collaboration or sharing that is not implemented.
- Treat Google Calendar as an optional integration, not a prerequisite for using MitiTask.

## Accessibility & Inclusion

Preserve keyboard access, visible focus, readable date labels, reduced-motion support, and usable touch targets on mobile.
