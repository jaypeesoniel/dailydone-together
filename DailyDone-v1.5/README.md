# DailyDone Together v1.5 — Custom Profile Icons

## GitHub Pages upload

This release is packaged in one folder. Extract the ZIP, open `DailyDone-v1.5`, select **all files inside that folder**, and upload them to the **root** of the existing `jaypeesoniel/dailydone-together` repository on the `main` branch. Replace same-named v1.4 files, then commit the upload. Do not upload the ZIP itself and do not place the contents inside another nested folder. Keep GitHub Pages configured to `main` / (root).

After GitHub Pages finishes deploying, open the site in Safari and refresh it. The service-worker cache has been bumped to v1.5 and removes older `dd-together-*` caches when the new worker activates. If the installed Home Screen app still shows the old version, close it fully, open the website in Safari, refresh, then reopen the Home Screen app.

Expected URL: `https://jaypeesoniel.github.io/dailydone-together/`

## First use

- Select Pogi or Ganda, then enter the temporary local PIN: Pogi `1234`, Ganda `5678`.
- Change the PIN under Settings > Change My PIN.
- These PINs are only a device-local accidental-tap lock. They are **not** secure online authentication.
- Default profile emblems: Pogi = Champion Shield, Ganda = Satin Ribbon, Shared = Happy Family.
- Change any profile or shared emblem under Settings > Profile Icons. The larger profile/header and preview emblems animate; small task-row emblems are static to keep lists readable.
- The Home Screen icon is the heart with two check marks.

## Included behavior

- Six appearance styles and saved display preferences.
- Profile selection and four-digit local PIN lock.
- Individual and shared tasks, blank first-use task list, quick task templates, edit and delete.
- Tap the task card to complete/reopen it.
- Swipe left to request deletion and swipe right to request moving to the next day; both show a confirmation first.
- Priority sorting, highest first by default, available in all list styles.
- Daily accomplishment, carry-over labels, notes, daily quotes, voice input where supported, keyboard Dictation fallback, race, collectibles, Together Points, reward redemption and monthly awards.
- Export/restore backup in Settings.

## Important limitation — synchronization is not enabled

This package is currently configured for **local mode** (`config.js` has `preview:true`). The two profiles can be used on the same browser/device, but separate phones do **not** synchronize tasks, selected emblems, collections, Together Points, or redemptions. The PINs and all local records stay in that device's browser storage. A live shared Supabase backend with authenticated accounts, row-level security and atomic shared-task/reward claims has not been configured or tested. Do not rely on this build for cross-device shared records yet, and do not put private or sensitive information in a public repository.

Voice recognition depends on browser support and microphone permission; on unsupported browsers, use the iPhone/Android keyboard Dictation feature. Physical iPhone/Android installation, microphone behavior, offline lifecycle and hosted-device persistence still require device testing.

## Upgrade note

Export a backup before replacing the previous version if you already have meaningful tasks. The app retains its existing local storage namespace so same-browser local records can remain available. The service worker cache is versioned to v1.5. Sample tasks visible in the review PDF were created only for screenshots and are **not** included in this package.
