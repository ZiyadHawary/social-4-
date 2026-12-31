# Social-4

Root comments and nested replies. Root comments notify the post owner and replies notify the parent author. Self-notifications are suppressed. is_seen is a serialized alias of is_read. Deleting a thread also hides its notifications.

**Postman documentation** — [Social-4.postman_collection.json](Social-4.postman_collection.json) is the importable local copy. No public link has been published. Add the reviewed documentation URL here before submitting.

## Run

Use Node.js 24, npm and a reachable MongoDB instance. Run one project at a time on port 3000 or choose different ports. Each project uses its own example database name.

```sh
npm ci
cp .env.example .env
```

Set DB_URI in the local .env file. Keep secrets out of Git.

Generate JWT_SECRET with `openssl rand -hex 32`. Set SMTP_URL and MAIL_FROM for signup and recovery. If sending failed after registration, configure SMTP and use resend. GOOGLE_CLIENT_ID is needed for Google ID tokens. If REDIS_URL is empty, OTPs use a MongoDB TTL collection. A code expires after 10 minutes. Access tokens last 15 minutes. Refresh sessions last at most seven days.

Optional live integrations require AWS_REGION, S3_BUCKET and the standard AWS credentials provider chain. For the example Lambda attach lambda/index.handler to the same bucket’s ObjectCreated event in a separate deployment. The handler removes objects larger than 5 MiB. For FCM set FIREBASE_PROJECT and Google application default credentials. Use a dedicated test project. No infrastructure is provisioned here.

```sh
npm run build
npm start
```

Run `npm test` independently. Tests launch a disposable MongoDB 8.0.12 instance. The first run may download the binary. Set MONGOMS_SYSTEM_BINARY to a matching local executable to use it offline.

Tests inject a local OTP recipient and simulated Google identity. They do not send email or verify a live Google account. Cloud credentials are unnecessary for tests. The signup and password examples are for development only.

## Postman workflow

Import the collection and use requests individually. Set email and password locally, register, enter the received otp, confirm and log in. The login script saves accessToken and refreshToken. Use two or three disposable accounts and separate environments to test access rules. Set userId to the other person’s ID. For private accounts switch to the owner and accept the requester. Test logout, password changes and deletes last. Clear tokens and personal values before sharing.

## API reference

| Method | Path | Expected status | Action |
|---|---|---:|---|
| GET | /health | 200 | Health.  |
| POST | /auth/signup | 201 | Register.  |
| POST | /auth/resend | 200 | Resend verification code.  |
| POST | /auth/confirm | 204 | Verify email.  |
| POST | /auth/login | 200 | Login.  |
| POST | /auth/refresh | 200 | Rotate refresh token.  |
| POST | /auth/google | 200 | Google sign-in.  |
| POST | /auth/forgot | 200 | Request password reset.  |
| POST | /auth/reset | 204 | Reset password.  |
| PATCH | /auth/password | 204 | Change password.  |
| POST | /auth/logout | 204 | logout.  |
| POST | /auth/logout-all | 204 | logout-all.  |
| GET | /users/me | 200 | My profile.  |
| PATCH | /users/me | 200 | Change profile and privacy.  |
| GET | /users/search?q=mar | 200 | Search.  |
| GET | /users/suggestions | 200 | Suggestions.  |
| GET | /users/following | 200 | Following.  |
| GET | /users/{{userId}} | 200 | View profile.  |
| POST | /users/{{userId}}/follow | 200 | Follow or request.  |
| PATCH | /users/requests/{{userId}} | 204 | Accept a request. Set accept to false to decline. |
| DELETE | /users/{{userId}}/follow | 204 | Unfollow.  |
| POST | /files | 201 | Upload image. Select a JPEG or PNG up to 5 MiB. |
| GET | /files/{{fileId}} | 200 | Signed download URL.  |
| DELETE | /files/{{fileId}} | 204 | Delete object.  |
| POST | /push/test | 204 | Send a test push. Use your test device only. |
| POST | /posts | 201 | Create post. Availability can also be friends or onlyMe. |
| GET | /posts/mine?page=1 | 200 | My posts.  |
| PUT | /posts/{{postId}}/like | 200 | Like post.  |
| POST | /comments | 201 | Create comment.  |
| GET | /posts/{{postId}}/comments | 200 | List comments.  |
| GET | /posts/{{postId}} | 200 | Read post.  |
| PATCH | /posts/{{postId}} | 200 | Edit post. Author only. |
| DELETE | /posts/{{postId}} | 204 | Remove post. Use the author or the post owner. |
| GET | /comments/{{commentId}} | 200 | Read comment.  |
| PATCH | /comments/{{commentId}} | 200 | Edit comment. Author only. |
| DELETE | /comments/{{commentId}} | 204 | Remove comment. Use the author or the post owner. |
| GET | /feed?page=1 | 200 | Visible posts.  |
| GET | /notifications | 200 | List notifications. Copy notification_id into notificationId. |
| PATCH | /notifications/{{notificationId}}/seen | 200 | Mark one seen.  |
| POST | /comments | 201 | Reply. Use the returned reply ID as commentId to edit or delete it. |
| GET | /comments/{{commentId}}/replies | 200 | Nested replies.  |
| GET | /notifications/unseen | 200 | Count unseen.  |
| PATCH | /notifications/seen | 204 | Mark all seen.  |
| DELETE | /notifications/{{notificationId}} | 204 | Delete one.  |
