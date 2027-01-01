# LiveKit voice interview integration

Placement-360 uses LiveKit Cloud Agent Builder for voice interviews. The Node.js backend creates a unique room, dispatches the configured LiveKit agent with interview metadata, and returns a short-lived participant token to the authenticated student. LiveKit Agent Builder posts its end-of-call summary/data-collection payload to the backend webhook.

## Render environment variables

Configure these in the Render backend service. Do not expose the API secret or webhook secret in the frontend.

- `LIVEKIT_URL`: LiveKit project WebSocket URL, for example `wss://your-project.livekit.cloud`.
- `LIVEKIT_API_KEY`: LiveKit project API key.
- `LIVEKIT_API_SECRET`: LiveKit project API secret.
- `LIVEKIT_AGENT_NAME`: Exact dispatch/agent name shown in LiveKit Agent Builder. This is not the project ID.
- `LIVEKIT_AGENT_WEBHOOK_SECRET`: A long random secret shared with the Agent Builder endpoint header.

## LiveKit Agent Builder configuration

In Advanced → Custom metadata, define the metadata names/types sent by the backend:

| Name | Type |
| --- | --- |
| `role` | String |
| `skills` | String |
| `difficulty` | String |
| `totalQuestions` | Number |
| `branch` | String |
| `student_name` | String |
| `interviewId` | String |
| `resumeBased` | Boolean |
| `resumeContext` | Object |

The backend dispatches these keys as JSON job metadata. Keep the four existing variables exactly named as above; metadata key names are case-sensitive.

### Call ending / summary endpoint

Set the Agent Builder summary and data collection endpoint URL to:

```
https://placement-360-pro.onrender.com/api/webhooks/livekit/agent-complete
```

Add this HTTP header in the endpoint configuration:

- Header name: `x-placement-webhook-secret`
- Header value: the LiveKit secret variable containing the same value as Render's `LIVEKIT_AGENT_WEBHOOK_SECRET`.

This is the backend domain currently configured as the production API base in the frontend. Confirm it is the active Render service and that this commit has deployed before testing the callback.

### Structured assessment results

Free-form conversation mode returns a summary but does not guarantee question-by-question answer data. For scored voice results, configure the Agent Builder's structured data collection to return an `answers` list. Each list item must be an object with:

- `question`: the interview question asked.
- `answer`: the student's answer.

The completion handler evaluates up to the interview's configured question count with the existing Placement-360 answer evaluator. If the agent only returns a summary, Placement-360 stores the summary and marks the interview complete, but no per-question scores are created. Do not interpret a zero score in that case as a failed candidate assessment.

## API routes

- `POST /api/interviews/voice/start` — authenticated student route; creates the interview, dispatches the agent and returns LiveKit connection credentials.
- `POST /api/interviews/voice/:interviewId/finish` — authenticated student route; closes the LiveKit room to trigger call ending.
- `POST /api/webhooks/livekit/agent-complete` — Agent Builder callback authenticated by `x-placement-webhook-secret`.

The webhook maps the callback to an interview using the unique LiveKit room name. Raw conversation transcripts are not stored.

## Frontend

The voice interview page connects to the returned LiveKit URL/token, publishes the student's microphone, plays remote audio and displays transcription when the agent publishes it. The browser loads the official LiveKit Client UMD bundle from jsDelivr; it does not need the LiveKit API secret.

## Deployment checklist

1. Add all five required LiveKit settings to Render.
2. Deploy the backend changes.
3. Add the exact Agent Builder dispatch name to `LIVEKIT_AGENT_NAME`.
4. Configure the Agent Builder metadata fields and endpoint header.
5. Deploy the frontend changes.
6. Test a student voice interview from role/skills selection through result history.
7. Confirm the LiveKit completion callback returns HTTP 200 and the interview is marked complete in MongoDB.
