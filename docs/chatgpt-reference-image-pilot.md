# ChatGPT reference-image pilot — 2026-12-30

## Observed issues
- Cloudflare Turnstile client console repeatedly returned `600010` during login; no authenticated session was established. Cloudflare classifies 600xxx as generic challenge failure / bot behavior detected, not a password error. The specific reason inside the verifier is not exposed.
- The existing MCP estimate schema had only text arguments and hardcoded `text_to_video`; the start path removed any extra input fields. Existing ChatGPT tool discovery had five tools and no file metadata.

## Changes
- Login and admin login show a sanitized Turnstile error code, offer manual retry when appropriate, and clear expired tokens. CAPTCHA requirements and Supabase authentication are unchanged. No automation exemption.
- New `pina_estimate_reference_generation` tool accepts a single ChatGPT file via `openai/fileParams` (JPEG/PNG/WebP, 10 MiB max). It is visible only if the server has an explicit, verified file-download host allowlist.
- The server authenticates the account, checks pilot/start permissions, fetches only exact allowlisted HTTPS hostnames without redirects, validates actual bytes and limits, uploads to the current private quarantine bucket, then invokes the existing authenticated confirmation and image safety checks. No alternative bypass path.
- The reference URL is included in the signed proposal and passed unchanged through the existing priced generation API only after the current human approval. The temporary ChatGPT source URL is NOT returned or persisted in the proposal. Existing text quotes keep their fingerprint format.
- The existing first-party storage promotion behavior publishes approved reference images; the existing storage retention policy applies. Image upload occurs before generation approval; no generation credits are charged until approved start.

## Preview rollout (not production-ready)
1. Set `PINA_MCP_FILE_DOWNLOAD_HOSTS` to the comma-separated **exact** hostnames observed in an authorized ChatGPT developer test. Do not use arbitrary user-supplied hostnames, wildcard domains, IP addresses, or disable TLS. If it is unset the sixth tool is not advertised.
2. Verify the current pilot generation and OAuth settings, then Scan Tools in ChatGPT developer configuration. Confirm the sixth tool and `openai/fileParams: ["file"]`.
3. From ChatGPT attach a harmless synthetic image, estimate reference generation, confirm quarantine safety and the quoted mode, model, price, image, watermark and account. Confirm the separately required human approval page is usable using a supported browser, then run one approved 16:9 generation.
4. Recheck unchanged text generation, authorization failures, incorrect MIME, blocked images, cross-user requests, proposal tampering, expired proposals and duplicate starts. Never publish live credentials, signed file URLs or raw CAPTCHA tokens to logs.
5. Only release production after real preview testing and the required plugin schema refresh/review. Existing Cloudflare bot detection is not disabled. The original human approval gate is unchanged; this is not a workaround for the cloud browser challenge.

References (consulted 2026-12-30):
- https://developers.cloudflare.com/turnstile/troubleshooting/client-side-errors/error-codes/
- https://developers.openai.com/plugins/reference (File APIs, Define file inputs)
