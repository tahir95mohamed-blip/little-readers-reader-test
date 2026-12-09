LITTLE READERS, BIG DREAMS — READER TEST

WHAT THIS IS
A simple one-page-at-a-time PDF reader with animated page changes, previous/next controls, zoom, fullscreen and optional audio players.

TEST LOCALLY
1. Put a PDF at books/sample-book.pdf.
2. Edit config.js and set the title, PDF path and audio file paths.
3. Because browsers may block local PDF loading, run a small local web server in this folder (for example: python -m http.server 8000) and open http://localhost:8000.
4. PDF.js is loaded from cdnjs, so an internet connection is needed for the viewer library.

ADD AUDIO
Put MP3 files in audio/ and add entries to the audio array in config.js, for example:
{ title: "Listen to the full story", src: "audio/full-story.mp3" },
{ title: "Activity 1", src: "audio/activity-1.mp3" }

PUBLISH
Upload the folder contents to a static web host that supports HTML, CSS, JS, PDF and MP3 files. Then embed the hosted reader URL in Google Sites using Insert > Embed > By URL.

IMPORTANT
This is a starter reader, not yet connected to your actual books. Hosting services may have storage, bandwidth or usage limits. Do not upload copyrighted materials publicly unless your permission covers that distribution and hosting arrangement.
