# Project memory

## Product intent & audience

- Personalized video-message product ("recado") for children: a quiz collects the child's name and preferences, generates a personalized video, followed by a delivery page, checkout (Pix via Disrupty), and upsell/offer flow.
- Also has a repurchase quiz at `/quiz-recompra` (was previously a link back to the old domain).
- Audience: Portuguese-speaking (Brazilian) parents/gift-givers; UI text in pt-BR.

## Brand personality & voice

- Warm, playful, child-focused tone (implied by personalized kids' content and friendly naming like "enfeites", "presentes").

## Visual design & UX direction

- Media-rich experience: intro/delivery videos, per-child audio, decorative assets ("enfeites"), gift images for add-ons.
- Canonical internal media path structure is `/media/recado/...` — the video player expects this layout; `build.sh` assembles published output to match it from source folders (e.g. videos, audios, enfeites, presentes, `05_fontes/vozes_nomes`).
- Delivery page includes a client-side video download (device assembles the file locally).

## Decisions, constraints & rationale

- Project must run fully self-hosted, with zero dependency on the old domain `recado.mundocentral.online`.
- Full voice-name bank (636 names + special recordings) was downloaded from the old server into `05_fontes/vozes_nomes` — this was the only content that existed solely there.
- All scripts, videos, audios, images, and offer JSONs (quiz, delivery page, checkout) now reference local paths; old-domain references were removed/replaced.
- A dedicated `build.sh` script (replacing an overly long inline build command) constructs the publishable version with the expected folder structure; paths were verified against the published output.
- Intentionally external third parties (kept by design): Disrupty (Pix payments), Meta Pixel, Google Fonts.
- Feature dropped: the optional "gerar de novo e mandar no WhatsApp" button — it relied on a cloud recorder on the old server that no longer exists; normal download still works.
- Publishing target is Netlify (not yet published at time of last action).

## Open questions & assumptions

- Netlify deployment still pending; success of the local build does not yet confirm production behavior.
- Assumed the 636-name voice bank covers all names users may enter; unknown behavior for names outside the bank (fallback unclear).
- No explicit `.bolt/prompt` instructions exist yet.