# VION English mobile — 0.1 prototype

Native React Native / Expo SDK 56 app for iOS and Android, isolated from the existing static website. This is a development prototype, not an installable release. From this directory, use Node 20.19+ and run npm install, npx expo install --fix, npx expo-doctor, npx expo start. Use an SDK-compatible Expo Go or development build. Generate and commit a lockfile after dependency verification. App identifiers are provisional and must be verified before signing.

Implemented: four native screens, three explicitly labelled demo expressions, practice feedback, device TTS (not human recordings), local bookmarks/progress, free Class 001 playback via the existing signed-URL endpoint. No secrets or database modifications. Playback network and physical-device compatibility remain untested.

Next: native login and secure session lifecycle; published catalogue and sentence audio through verified existing APIs; server-side membership access; learning progress sync; account deletion and privacy disclosures; iOS/Android store billing and China filing requirements. Test on actual devices before release. Do not embed server keys, bypass content entitlements or include external payment prompts for digital goods. Existing website production is unchanged.

Source reference: root classes.html and lib/handlers/vion-activation.js.
