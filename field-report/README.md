# Journey of Wonders

Run `node check.cjs` from the repository root before previewing a fresh checkout.
The same command runs in the GitHub Pages build. It joins the seven binary parts
in numerical order and checks the SHA-256 digest before writing the single MP4
to `dist/videos/journey-of-wonders.mp4`. Existing video files are verified and
never overwritten. Only the contents of `dist` are published to Pages.

The 720p web copy preserves the full running time and original AAC audio.
The seven files are byte ranges of one MP4 and cannot be played individually.
For a new report, use a new video filename and update the video block in
`dist/articles/00.js` along with its poster, credit and duration.
