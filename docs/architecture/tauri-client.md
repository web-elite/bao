# BAO Cross-platform Client Architecture

**Decision:** Tauri 2 + the existing React/TypeScript frontend.

Tauri 2 supports Windows, macOS, Linux, Android, and iOS. It renders the web UI in the operating system WebView and provides a Rust application core with native plugin APIs.

Flutter is a separate cross-platform UI framework based on Dart. It is not required here: choosing Flutter would mean maintaining another client UI instead of reusing the React application already in this repository.

Official documentation:
- https://tauri.app/start/
- https://v2.tauri.app/
- https://v2.tauri.app/reference/webview-versions/

## Target matrix

| Platform | Client |
|---|---|
| Web | React + TypeScript + Vite |
| Windows | Tauri 2 |
| macOS | Tauri 2 |
| Linux | Tauri 2 |
| Android | Tauri 2 |
| iOS | Tauri 2 |

## Repository target

```text
apps/
  web/                 # Shared React UI and browser app
  api/                 # Rust + Axum server API
  desktop/
    src-tauri/         # Tauri shell, Rust commands, capabilities
```

The Tauri shell should reuse the shared web frontend. Do not fork the UI unless a platform-specific requirement justifies it.

## Platform caveats

- Not every Tauri plugin or native capability is available on every target.
- iOS builds require macOS and Xcode; Android builds require Android SDK/NDK tooling.
- WebViews differ: WebView2 on Windows, WKWebView on Apple platforms, WebKitGTK on Linux, Android System WebView on Android.
- Test Persian fonts, RTL layout, keyboard behavior, safe areas, notifications, deep links, and file access on real devices.
- Packaging, signing, permissions, and release pipelines remain platform-specific.

## Network and secrets

Tauri clients call the BAO API over HTTPS. They never contain the Dariche AI API key. Server configuration:

- `DARICHEAI_BASE_URL=https://api.daricheai.ir/v1`
- `DARICHEAI_API_KEY=<server-side secret>`

The operator configures routing and model aliases in Dariche AI / OmniRoute. BAO forwards the model alias unchanged.

## Implementation sequence

1. Keep React as the single shared UI.
2. Connect the web client to the BAO Rust API.
3. Add a Tauri 2 shell around the shared UI.
4. Add only required native plugins with least-privilege capabilities.
5. Configure CI builds and signing for each target.
6. Validate each platform before calling it release-ready.
