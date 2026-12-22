# Local interface

Base http://127.0.0.1:4000. Use JSON and send Authorization with Bearer and the sign-in token. Tokens live in sessionStorage per tab. Only the web origin http://127.0.0.1:3000 receives browser access.

| Method and path | Request and response |
|---|---|
| GET /health | Process identity and simulation flag |
| GET /health/ready | Database name, PostGIS version and Redis PONG |
| POST /login | email and password return id, role and opaque token |
| POST /logout | Invalidate this token and disconnect its sockets, 204 |
| GET /dashboard/:role | Authorized incidents and role-scoped fleet including duty and availability |
| POST /guest/reports | Public report payload plus a random 32-byte key encoded as 64 lowercase hex digits. Repeat both key and UUID on retry. Limit 20 attempts per IP per minute. |
| POST /guest/track | Public JSON body containing key. Returns id and status only for 24 hours. The browser reads the URL fragment locally and polls every three seconds. |
| POST /shift/start or /shift/move | Driver sends a simulated point as [longitude, latitude]. Changes trigger fleet refresh. |
| POST /shift/end | Driver sends an empty object. Busy units receive 409. |
| POST /incidents/:id/verify | Dispatcher confirms a reported case with an empty object. Only verified cases can be assigned. |
| POST /reports | Citizen sends requestId UUID, category, landmark, point and integer casualties 1–99. Reuse the UUID for retries. Returns id and status. |
| POST /incidents/:id/assign | Dispatcher supplies vehicle code, e.g. RG-01 |
| POST /incidents/:id/acknowledge | Assigned driver sends empty object |
| POST /incidents/:id/close | Dispatcher ends acknowledged exercise with empty object |

See packages/contracts for accepted values. Errors include 400 invalid body, 401 expired login, 403 denied role, 409 conflict, 429 sign-in threshold and 503 service failure. Socket.IO uses auth.token on the same API port. A refresh signal after commit prompts a new authorized dashboard read. Reconnect fetches a full snapshot. Durable push retries and incremental replay remain planned.
