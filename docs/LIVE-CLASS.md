# Ask Leko

Ask Leko is Leko’s **voice and text** Q&A experience with mission context. You can talk to Leko in real time (voice) or chat by text; both use the current mission when available.

- **Voice mode:** Real-time two-way voice with the **Gemini Live API**. You talk and get spoken answers. Sessions longer than 10 seconds are saved to your **Past Classes** history.
- **Text mode:** Chat-style Q&A using **Gemini 3 Flash** in the Text tab. Same mission context as voice; type your question and get a text reply.

For which **model** is used and how to override it, see [MODELS.md](MODELS.md).

---

## Voice mode (real-time voice)

- **Two-way voice:** Your microphone streams to Gemini; Leko’s replies are played through your speakers.
- **Mission context:** When you start from a mission, the system instruction includes the mission title, summary, and key outline points so Leko stays on topic.
- **Session history:** Past voice sessions (topic, duration, transcript, optional summary) are loaded from the backend and shown in the Ask Leko UI.

---

## Barge-in (interruption) – voice only

When you **talk while Leko is speaking**, the server can signal that the model was interrupted (barge-in). The app handles this so Leko stops playing immediately and the next response starts from “now.”

1. **Server:** The Live API sends a message with `serverContent.interrupted` when it detects that the user has started speaking and the model should stop.
2. **Client:** On that message, the app:
   - Stops all currently playing or scheduled **buffer sources** (so no old audio continues when the next response starts).
   - Mutes the output gain (belt-and-braces) and resets the playback schedule so the next model audio starts at the current time.
   - Clears the “talking” state and timeout so the UI shows that Leko is not speaking.
3. When **new** model audio arrives, the app sets the gain back to 1 and plays it as usual.

There is no “thinking” or “thought” UI; the only visible state is whether Leko is talking (based on playback).

### Technical note

Playback goes through a single **GainNode**; each chunk is an **AudioBufferSourceNode** added to a set of “playing” sources. On `serverContent.interrupted`, every source in that set is stopped (`.stop()`), the set is cleared, and the gain is set to 0. When the next model turn with audio arrives, the gain is set back to 1 and new sources are created and tracked. Stopping the sources prevents the previous sentence from still playing under the new one after unmute.
