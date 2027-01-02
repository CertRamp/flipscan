# FlipScan – Google Play readiness

## Current Android build milestone

- Capacitor Android shell configured with application ID `com.certramp.flipscan`.
- GitHub Actions generates the Android project and produces a debug APK plus an **unsigned** release Android App Bundle (AAB).
- The APK is for development/device testing. The unsigned AAB is a packaging check only; it is not upload-ready for Google Play.

## Blocking items before external testing

1. **Backend connectivity:** the current web client calls `/api/analyze` with a relative URL. A locally bundled Android WebView cannot reach the Render API that way. Add an explicit API base URL and a narrowly scoped CORS policy, then test Android-to-Render requests.
2. **Authentication:** the current backend uses one shared `APP_PASSWORD` as HTTP Basic authentication for the whole site and API. This is suitable only for a controlled prototype. Do not ship a shared production password embedded in an app. Implement individual user authentication, secure session handling, account deletion and abuse controls before public release.
3. **Privacy:** document image processing, retention, third-party processing by OpenAI, data deletion, privacy contact and Google Play Data safety declarations. Confirm whether images are stored; do not claim they are not unless verified.
4. **Native device testing:** test camera capture, gallery selection, image compression, upload, result rendering, external links, navigation, process interruption and Android back behavior on real devices.
5. **Release signing:** create and securely store a release keystore outside the repository. Configure GitHub Actions secrets only after the owner has created and backed up the key. A signed AAB is required for a Play release.
6. **Play Console:** complete developer account verification, app access instructions, content rating, target audience, ads declaration, Data safety, privacy policy URL, store listing and required testing track. Google may impose account-specific closed-testing requirements.

## Release policy

- Never commit signing keys, passwords, API keys or service credentials.
- Never use a debug APK or unsigned AAB as a production release.
- Never upload or publish to Google Play without explicit owner approval.
- A successful CI build does not prove that the app is store-compliant or functional on a physical device.
