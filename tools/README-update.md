# Anunnaki post update (preview only)

`tools/update-posts.mjs` prepares a preview of new `from:enbuyuksir Anunnaki` posts. It never runs git, never touches the network and never writes inside the repository. A bot does the X search and the translation.

Repository: `/workspace/apps/anunnaki-enbuyuksir`
Work folder: `/workspace/apps/anunnaki/preview` (change with `--out DIR`, must be outside the repository)

## Weekly steps for the bot

1. Refresh the checkout.

```
git -C /workspace/apps/anunnaki-enbuyuksir pull --ff-only
```

2. Get the search request. It uses the newest known post id (from `data/posts.json` and `/workspace/apps/anunnaki/data-raw/posts.json`). Add `--since-id ID` to override.

```
cd /workspace/apps/anunnaki-enbuyuksir && node tools/update-posts.mjs prepare
```

3. Call the X tool `search_posts_all` with the parameters in `/workspace/apps/anunnaki/preview/fetch-request.json`. While `meta.next_token` exists, call again with `pagination_token`. Save all pages as one JSON array in `/workspace/apps/anunnaki/preview/raw.json`. If nothing matched, save `[{"meta":{"result_count":0}}]`.

4. Ingest the results.

```
cd /workspace/apps/anunnaki-enbuyuksir && node tools/update-posts.mjs ingest /workspace/apps/anunnaki/preview/raw.json
```

This writes `staging.json` and `TODO.md` in the work folder. Known posts, reposts, other authors and exact duplicates are skipped. Re-running ingest keeps translations already filled in.

5. If there are new posts, read `/workspace/apps/anunnaki/preview/TODO.md` and edit `/workspace/apps/anunnaki/preview/staging.json`. For each post:
   - set `keep` to false for repeats, translations of an existing post or very short replies;
   - check `themes`, `chapter` and `source` (the tool only guesses them from keywords);
   - fill `en.summary` and `en.quote`, then `fr.summary` and `fr.quote`, in the same style as `data/content.*.json`.

6. Build the preview. It fails with a list of problems if anything is missing.

```
cd /workspace/apps/anunnaki-enbuyuksir && node tools/update-posts.mjs build-preview
```

Outputs:
- `/workspace/apps/anunnaki/preview/RESUME.md`: count, summaries, proposed chapters, links.
- `/workspace/apps/anunnaki/preview/site/`: a full local copy of the app with the new posts added under "more posts" of their chapter.

7. Send Pascal the summary and ask for his go. Stop there.

## Only after Pascal's go

Copy the four data files from `preview/site/data/` (`posts.json`, `story.json`, `content.en.json`, `content.fr.json`) into the repository's `data/`. Bump the version in `js/app.js`, `sw.js`, `index.html` and `strings/*.json`, update the collection date in the strings and README, run `node tests/check.mjs`, then commit and push normally. Optionally link the new posts in `data/explore.json`.

## Test

```
node tests/update.mjs
```

Uses the fake fixture `tests/fixtures/update-raw.json` in a temporary folder.
