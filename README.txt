AUTO PARADISE PWA PROOF OF CONCEPT

This is a static, installable PWA prototype. It currently uses sample schedule data stored in app.js.
It is not connected to Google Sheets yet and does not send push notifications.

WHAT WORKS
- Mobile-first Auto Paradise dark motorsports interface
- Home screen style / standalone PWA configuration
- Run group selection
- Run group saved locally on the device
- Schedule filtered to the selected run group
- Countdown to the next upcoming sample session
- Basic offline caching after first successful load

IMPORTANT
- The schedule times are sample data. They are not real event information. If the sample day has already passed, the demo countdown rolls to the next day so the prototype remains usable.
- PWA installation and service workers require HTTPS (or localhost for local testing).
- On iPhone, open the HTTPS URL in Safari, tap Share, then Add to Home Screen.
- Push notifications are not included in this proof of concept.
- To connect Google Sheets later, we will replace the sample EVENT data in app.js with a fetch to a Google Apps Script web app endpoint.

HOSTING
Upload the contents of this folder to an HTTPS static host. Keep the directory structure intact.
