# Tattva AI

Tattva AI captures practical expertise from video and voice, organizes it as evidence-linked knowledge, and makes structured datasets discoverable through a data exchange. This repository brings the capture experience, intelligence studio, indexing pipeline, knowledge service, and marketplace into one local workspace.

## Product areas

- **Capture:** a mobile-first PWA with a video capture interface, Hindi question audio, and an interview workflow with Sarvam speech recognition.
- **Intelligence studio:** a guided workspace for exploring source footage, collecting expert explanations, and reviewing structured claims.
- **Data exchange:** browse datasets by industry, inspect process stages and supporting evidence, and prepare buyer and contributor requests.
- **Video indexing:** sample frames and audio from an authorized MP4 and generate timestamped visual descriptions and transcript segments with Gemini.
- **Knowledge and agents:** index source records in SQLite, retrieve matching evidence, and create source-linked drafts locally or with Sarvam. Claims and citations are presented for human review.
- **Android:** an Android Studio WebView shell for the mobile PWA, configured for local emulator development.

## Quick start

### Requirements

- Node.js 22 or later
- Python 3.10 or later, with SQLite FTS5 enabled, for the knowledge and indexing workflow
- FFmpeg and ffprobe on `PATH` for video indexing
- An authorized MP4 and provider credentials for live processing

Clone the repository, then run:

```bash
git clone https://github.com/Devesh929/tattva.ai.git
cd tattva.ai
npm install
npm start
```

Open **http://localhost:3000**. The application starts without provider credentials. The default server binds to `127.0.0.1`.

| Workspace | Local URL |
| --- | --- |
| Studio and home | http://localhost:3000/ |
| Worker capture | http://localhost:3000/mobile/ |
| Live voice and camera | http://localhost:3000/mobile/live.html |
| Interview workflow | http://localhost:3000/mobile/interview.html |
| Data exchange | http://localhost:3000/marketplace/ |
| Video and knowledge workflow | http://localhost:3000/pipeline/ |

### Provider configuration

Set credentials as environment variables in the shell that starts the server. Do not place real keys in source files or commit them. `.env.example` documents non-secret options; a `.env` file is optional and ignored by Git.

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Enables Gemini video indexing. |
| `SARVAM_API_KEY` | Enables Sarvam speech recognition, voice synthesis, and AI drafts. |
| `APP_MODE` | Set to `auto` to enable configured Sarvam services. |
| `VIDEO_PATH` | Optional absolute path to an authorized MP4 used by the studio. |
| `PORT`, `HOST` | Server address; defaults are `3000` and `127.0.0.1`. |
| `PRIVATE_DATA_ENABLED` | Set to `1` to load a locally supplied private catalog. |

In PowerShell, credentials can be entered without saving them in a file:

```powershell
$gemini = Read-Host 'Gemini API key' -AsSecureString
$sarvam = Read-Host 'Sarvam API key' -AsSecureString
$env:GEMINI_API_KEY = [System.Net.NetworkCredential]::new('', $gemini).Password
$env:SARVAM_API_KEY = [System.Net.NetworkCredential]::new('', $sarvam).Password
$env:APP_MODE = 'auto'
npm start
```

After stopping the server, remove the variables from the shell with `Remove-Item Env:GEMINI_API_KEY, Env:SARVAM_API_KEY`. Use credentials with appropriate access and usage limits.

## Video-to-knowledge workflow

1. Open **Index & research** in the data exchange.
2. Select an authorized MP4, enter a dataset ID, and estimate the work.
3. Confirm permission to process the footage and start indexing. Sampled frames and audio are sent to Gemini. Completed results are imported into the local knowledge database.
4. Search the evidence and create an extractive local draft or a Sarvam AI draft. The AI draft sends retrieved excerpts to Sarvam and validates returned evidence IDs.
5. Review the claims against their sources and export the result as JSON.

The indexer defaults to one sampled frame every five seconds and 30-second audio chunks. It limits a job to 1,000 estimated frames and 250 estimated provider requests. Timestamps and generated claims are candidates for review; a valid citation does not independently verify a claim. Search currently uses SQLite full-text matching.

The public repository includes marketplace collection templates. Source footage, private catalog records, generated indexes and API keys are not included. To use a private catalog, place authorized data in `private-reference/enterprise/` and set `PRIVATE_DATA_ENABLED=1`. Local uploads, indexes and the database are stored under `local-pipeline/`. Job status is held in server memory.

For CLI indexing, resume options, usage estimates, and output formats, see [video_indexer/README.md](video_indexer/README.md).

## Live voice and camera

Open the worker capture page and select **Start a live conversation**. After consent, the browser streams microphone audio to the local server over WebSocket. The server forwards audio to Sarvam's real-time speech service. At the end of a spoken turn it sends a recent camera frame to Gemini, searches the local knowledge base, and provides the transcript, visual description and retrieved evidence to the Sarvam agent. The response is synthesized by Sarvam and played in the browser. Camera frames are sampled rather than continuously analyzed, and microphone input pauses while the agent is responding to avoid audio feedback.

Live sessions require both provider keys, `APP_MODE=auto`, internet access, and a browser that supports camera, microphone and AudioWorklet. The browser requires a secure context: `localhost` works on the same device; a phone needs an appropriately configured HTTPS origin. Live WebSocket sessions are restricted to loopback in this local configuration. Audio and frames are sent to the respective providers, and visual descriptions and retrieved evidence may be sent to Sarvam. Session context is kept in memory and is discarded when the connection closes. Provider latency, transcription accuracy and visual interpretation can vary; observations are not verified facts.

## Android

Open `android/` in Android Studio and run the application on an emulator while the Node server is listening on port 3000. The Android shell reaches the host server using `10.0.2.2`. Native camera and microphone permission handling, release signing, and HTTPS configuration need to be added for a device release; the PWA supports browser capture on a secure origin.

## Repository structure

```text
android/                 Android Studio application shell
contracts/               Structured output schemas
prompts/                 Interview and agent prompts
public/                  Studio, mobile PWA, marketplace and pipeline UI
scripts/                 Audio generation utilities
services/knowledge/      Knowledge ingestion, search and draft service
tests/                   Application and provider integration tests
video_indexer/           Gemini video and audio indexing pipeline
server.mjs               Local application and Sarvam API server
pipeline.mjs             Indexing job and knowledge API orchestration
```

## Verification

```bash
npm test
python -m unittest discover -s services/knowledge -p "test_*.py" -v
python -m unittest discover -s video_indexer -p "test_*.py" -v
```

Provider integrations require valid credentials, model access, network connectivity, and sufficient account credits. The application is designed for local operation; a public deployment requires authentication, access control, durable job processing, managed secrets, monitoring, and appropriate source-rights and privacy controls.
