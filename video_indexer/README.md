# Standalone video knowledge indexer

This experimental command-line tool extracts still frames and audio from a local video, sends them to Gemini, aligns descriptions and transcriptions by timestamp, and creates a searchable SQLite FTS5 knowledge base. The local `/pipeline/` workspace can run it and import completed results into the application knowledge base. The original source video is not modified.

## Requirements

- Python 3.10+ and FFmpeg (`ffmpeg` and `ffprobe` on PATH), or use the separate Dockerfile below.
- A Gemini API key and model access. Keep your key out of files and source control. The tool reads `GEMINI_API_KEY` only from its process environment. No Gemini key is included.
- Permission to send the video/audio to the Gemini API. Each run may incur charges; see [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing).

## Local use

```powershell
# Ask for your Gemini key without putting it in shell history or a file.
$secure = Read-Host 'Gemini API key' -AsSecureString
$env:GEMINI_API_KEY = [System.Net.NetworkCredential]::new('', $secure).Password
python video_indexer/indexer.py index "C:/path/to/your-video.mp4" --output "index-output" --dry-run
python video_indexer/indexer.py index "C:/path/to/your-video.mp4" --output "index-output"
python video_indexer/indexer.py search --output "index-output" "capacitor wire"
Remove-Item Env:GEMINI_API_KEY
```

Do not commit output: it can contain private transcript and video-derived content. Output is kept where you specify; temporary frame/audio files are removed after processing. Frame/audio content is sent to Google; prompts and model outputs must be reviewed before reuse.

The default samples **one frame every five seconds**, sends batches of six frames, and transcribes 30-second audio chunks. For actual frame-by-frame analysis use `--every-frame`, but first run with `--dry-run` and then deliberately set `--max-frames` and `--max-requests` above the estimates. A 10-minute, 30-fps video can have ~18,000 frames and thousands of requests. Limits default to 1,000 frames and 250 requests; retries can exceed the estimated request count. Use `--model` to select a Gemini model available to your account. Use `--resume` with the same video and settings after interruption: completed chunks are cached. Gemini-generated audio timestamps are estimates and need review.

## Separate Docker tool

From the project root, build this independent tool (it does not change the website image). The example assumes an authorized video named `source.mp4` is in a local `media` directory; change the mount and filename as needed:

```powershell
docker build -t tattva-indexer ./video_indexer
$secure = Read-Host 'Gemini API key' -AsSecureString
$env:GEMINI_API_KEY = [System.Net.NetworkCredential]::new('', $secure).Password
New-Item -ItemType Directory -Force index-output | Out-Null
docker run --rm -e GEMINI_API_KEY -v "${PWD}/media:/input:ro" -v "${PWD}/index-output:/output" tattva-indexer index /input/source.mp4 --output /output --dry-run
docker run --rm -e GEMINI_API_KEY -v "${PWD}/media:/input:ro" -v "${PWD}/index-output:/output" tattva-indexer index /input/source.mp4 --output /output
docker run --rm -v "${PWD}/index-output:/output" tattva-indexer search --output /output "capacitor wire"
Remove-Item Env:GEMINI_API_KEY
```

Docker's `-e GEMINI_API_KEY` exposes the key to the container and its host administrator; use a dedicated key and avoid public/shared machines. Never embed it in an image. For production use a proper secret manager.

## Output

- `manifest.json`: source hash, configuration, status, counts and provider-reported token usage when available.
- `frames.json`: per-frame timestamp, visual description, visible text, objects and uncertainty.
- `transcript.json`: original-language transcription with estimated start/end timestamps.
- `knowledge.sqlite3`: full-text-searchable frame and transcript records.
- `chunks/`: completed request results for resume.

`nearby_transcript_ids` links items by time (within two seconds); it does **not** mean the speech confirms the image. All model output is an unreviewed draft, not verified evidence. The tool does not perform speaker verification, claim validation, vector embeddings or automatic promotion to a production knowledge base. Full-text search is lexical and language-dependent.

## Tests

`python -m unittest discover -s video_indexer -p "test_*.py" -v`. The media extraction test is skipped if FFmpeg is unavailable; it can be run inside the tool image: `docker run --rm --entrypoint python tattva-indexer -m unittest discover -s /tool -v`.
