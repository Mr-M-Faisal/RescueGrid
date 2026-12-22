# Local interface

Base http://127.0.0.1:4000. Use JSON and send Authorization with Bearer and the sign-in token. Tokens live in sessionStorage per tab. Only the web origin http://127.0.0.1:3000 receives browser access.

| Method and path | Request and response |
|---|---|
| GET /health | Process identity and simulation flag |
| GET /health/ready | Database name, PostGIS version and Redis PONG |
| POST /login | email and password return id, role and opaque token |
| POST /logout | Invalidate this token and disconnect its sockets, 204 |
| GET /dashboard/:role | Authorized incidents and eligible demo fleet |
| POST /reports | Citizen sends requestId UUID, category, landmark and integer casualties 1–99. Reuse the UUID for retries. Returns id and status. |
| POST /incidents/:id/assign | Dispatcher supplies vehicle code, e.g. RG-01 |
| POST /incidents/:id/acknowledge | Assigned driver sends empty object |
| POST /incidents/:id/close | Dispatcher ends acknowledged exercise with empty object |

See packages/contracts for accepted values. Errors include 400 invalid body, 401 expired login, 403 denied role, 409 conflict, 429 sign-in threshold and 503 service failure. Socket.IO uses auth.token on the same API port. A refresh signal after commit prompts a new authorized dashboard read. Reconnect fetches a full snapshot. Durable push retries and incremental replay remain planned.
