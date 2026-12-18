# ADR-0005: Tauri 2 for cross-platform clients

- **Status:** Accepted
- **Date:** 2026-12-18

## Context

BAO needs browser, desktop, and mobile clients. The repository already contains a React + TypeScript + Vite frontend and a Rust + Axum backend. Maintaining a second UI framework would duplicate product and testing work.

## Decision

Use Tauri 2 to package the existing React frontend for Windows, macOS, Linux, Android, and iOS. Keep the browser client first-class. All clients communicate with the BAO Rust API over HTTPS.

## Consequences

**Benefits**
- Reuse the React UI across web, desktop, and mobile.
- Keep the native application core in Rust.
- Avoid a parallel Flutter/Dart UI.

**Trade-offs**
- WebView behavior and plugin support vary by platform.
- iOS builds require macOS/Xcode; Android builds require Android tooling.
- Signing, permissions, packaging, and release automation remain platform-specific.

## Security

Provider credentials remain exclusively in the Rust server environment. Tauri bundles are client software and must never contain the Dariche AI API key.
