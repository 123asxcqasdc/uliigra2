# Uli locales

Russian is the source language in the HTML and application scripts. `en.json` maps Russian interface text to English. For messages with dynamic values, use numbered placeholders (`{0}`, `{1}`) in the source and the translation. Keep `Ули` → `Uli`.

`locale.js` applies labels and status messages without replacing elements or reloading the page. The `uli_locale` localStorage preference is shared between tabs on the same origin. If no language has been chosen, the first supported browser language is used (Russian is the fallback). Pages that should follow the preference without displaying the selector (including Ulipad and Globe) load the script with `data-no-switch`. Use `translate="no"` for user-generated content or values that should remain unchanged. For native dialogs use `window.uliTranslate` before displaying the message.

Uploaded files, user-created articles, and content inside the bundled game are not maintained in this dictionary.
