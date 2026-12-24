# Wisdom & Words Android app (Trusted Web Activity)

This branch holds only the Android wrapper for the Practice website. It is not the website and is not published by
GitHub Pages. The app opens https://terarameshreddy81-stack.github.io/Practice/rr.html in Chrome as a full-screen app.

GitHub Actions builds an unsigned app bundle and APK into `out/` on every push. They are signed with the upload key,
which is kept privately and never stored here, before upload to Google Play.

Made with Bubblewrap (@bubblewrap/core 1.28.1). Package: in.wisdomandwords.practice.
