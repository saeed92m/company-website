# Architecture

## Principles

- Static-first and performance-oriented.
- Content separated from application code.
- Componentized UI with a documented design system.
- Multilingual from the architectural foundation.
- Correct RTL/LTR behavior is mandatory.
- Accessibility, SEO, security, and observability are release requirements.
- Future CMS/API/CRM/portal integrations must not require a full rewrite.

## Proposed implementation direction

A modern static/hybrid frontend is implemented with Astro and static output. Astro is the confirmed implementation choice for the current website baseline; future CMS/API/CRM integrations remain intentionally decoupled from the public information architecture.

## Environments

Development → Preview/Staging → Production

## Future expansion

The architecture must allow addition of APIs, headless CMS or WordPress, CRM, authenticated portals, research services, analytics, and other backend capabilities without restructuring the public-facing information architecture.


## Website administration data architecture

- [Administration Data Model & RLS Design v1](ADMIN-DATA-MODEL-v1.md) defines the first CMS vertical slice, audit model, privacy boundaries, and negative authorization tests.
- [ADR-0011](../adr/0011-website-admin-data-boundary-and-rls.md) records the data boundary and RLS strategy.
- Both are design artifacts only. No application tables or RLS policies have been created in the live Supabase project.
