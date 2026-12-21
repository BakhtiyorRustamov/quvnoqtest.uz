# MoviyDaftar video publishing

The site creates jobs in Supabase. GitHub Actions runs Chromium and FFmpeg, then uploads each video. Your PC can stay off. The switches below are off by default. The old terminal tools still work independently.

## 1. Prepare the queue and protect your keys

1. In the [Supabase dashboard](https://supabase.com/dashboard), open the project used by your Vercel production app. In Table Editor check for `social_videos`. If the migration hasn't been applied, open [the SQL file](supabase/migrations/20261220000000_social_videos.sql), copy its contents, and run them once in SQL Editor → New query. Confirm you see the table and a **private** Storage bucket named `social-renders`.
2. Open [GitHub Environments](https://github.com/BakhtiyorRustamov/quvnoqtest.uz/settings/environments). Create **social-publishing**. Under Deployment branches and tags allow only the branch `main`. Keep write access to main limited to people you trust. Anyone who can change this workflow on main can access its credentials. The Supabase service key has broad database privileges.
3. Under **Environment secrets** add the values below. Never put keys in repository files, screenshots, issues, chat or ordinary variables. This repository is public.
4. In [Vercel](https://vercel.com/quvnoq-test/quvnoqtest-uz/settings/environment-variables), select Production. Ensure the existing Supabase values match the environment secrets, the Google AI key is set, and `VIDEO_SECRET` matches GitHub exactly. Use a password manager to generate a long random secret if missing. Keep `SOCIAL_VIDEO_QUEUE` off for now.

| GitHub environment secret | Value |
| --- | --- |
| NEXT_PUBLIC_SUPABASE_URL | Supabase project URL without trailing slash |
| SUPABASE_SERVICE_ROLE_KEY | Same service role key as the production server |
| VIDEO_SECRET | Same server-only secret as Vercel |
| YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN | Three separate secrets from step 2 |
| IG_USER_ID, IG_ACCESS_TOKEN | Two separate secrets from step 3 |

## 2. Create and authorize YouTube

1. Sign into YouTube with the Google account that should own the channel. Open [your channels](https://www.youtube.com/channel_switcher), choose **Create a channel**, and enter MoviyDaftar and an available handle. Add the notebook icon and https://www.moviydaftar.uz. If you already have a channel, select it.
2. In [Google Cloud](https://console.cloud.google.com/) create or select the MoviyDaftar project. Enable [YouTube Data API v3](https://console.cloud.google.com/apis/library/youtube.googleapis.com).
3. Open [Google Auth Platform](https://console.cloud.google.com/auth/overview). Configure branding, support email and audience. For External testing, add the channel owner as a test user. Add the scope `https://www.googleapis.com/auth/youtube.upload` in Data Access.
4. In Clients create a **Web application** OAuth client for this browser setup. Add the exact authorized redirect URI `https://developers.google.com/oauthplayground`. Save the client ID and secret as `YT_CLIENT_ID` and `YT_CLIENT_SECRET`.
5. In [Google OAuth Playground](https://developers.google.com/oauthplayground/) open the gear, enable **Use your own OAuth credentials**, enter that client ID and secret, and choose Offline access and Consent Screen. In Step 1 paste the upload scope above. Authorize APIs, select the correct channel and grant upload access. In Step 2 exchange the authorization code. Save **Refresh token** as `YT_REFRESH_TOKEN`. The short-lived access token is a different value.
6. External apps in Testing normally get a seven-day refresh token for this scope. For ongoing use, complete Google's applicable production and verification steps and reauthorize after switching to production. Check actual visibility and audience in YouTube Studio. [OAuth details](https://developers.google.com/identity/protocols/oauth2) · [YouTube audience guidance](https://support.google.com/youtube/answer/9528076)

## 3. Connect Instagram Reels through Facebook Login

1. Create or sign in to the MoviyDaftar Instagram account. In Instagram settings switch to a professional **Business** or **Creator** account. Create a [Facebook Page](https://www.facebook.com/pages/create/) you manage. In the Page settings under Linked accounts connect Instagram and confirm the correct profile.
2. At [Meta for Developers](https://developers.facebook.com/apps/) create a business app. Set up the Instagram API **with Facebook Login**. Add the person who manages the Page to the app's roles for testing. Complete any access review or business verification shown for your use case.
3. Open [Graph API Explorer](https://developers.facebook.com/tools/explorer/), choose your app, generate a **User Access Token**, and grant `pages_show_list`, `pages_read_engagement`, `instagram_basic` and `instagram_content_publish`. Select the linked Page during consent. Use [Access Token Debugger](https://developers.facebook.com/tools/debug/accesstoken/) to inspect and extend the user token where available. Use the extended user token in Explorer.
4. In Explorer run a GET for `me/accounts?fields=name,id,access_token,instagram_business_account{id,username}`. Identify the correct Page and Instagram username. Copy that Page's **access_token** to `IG_ACCESS_TOKEN` and **instagram_business_account.id** to `IG_USER_ID`. Do not use the Facebook Page ID. If the linked account is missing, check the account type, Page link and granted Page access. [Meta's API examples](https://www.postman.com/meta/instagram/collection/6yqw8pt/instagram-api)
5. Check token expiration and renew revoked or expired credentials. This workflow does not renew Meta credentials. Instagram fetches an expiring signed link to the MP4. Verify the Supabase [file size limit](https://supabase.com/docs/guides/storage/uploads/file-limits) supports your videos.

## 4. Start safely, then go public

Open [GitHub Actions variables](https://github.com/BakhtiyorRustamov/quvnoqtest.uz/settings/variables/actions) and create **repository variables**. Use lowercase values. These switches are not secrets.

| Variable | First test | Production |
| --- | --- | --- |
| YT_PRIVACY | private | public, unlisted or private. Remove to disable YouTube. |
| YT_KIDS | yes or no | Choose the correct audience for the whole batch. If audiences differ, use private and classify individually in Studio before publishing. |
| IG_PUBLISH | off | on enables immediate public Reels |
| SOCIAL_WORKER | off | on enables the worker |

1. In Vercel Production set `SOCIAL_VIDEO_QUEUE=on` and redeploy. This starts collecting new events. Confirm students' privacy notices and permissions cover this use first. A successful main narration queues one video per lesson and narration version. Replays and the simpler audio track do not create duplicates.
2. Ask a non-personal example such as “Fotosintez qanday ishlaydi?” in Muxtasar or Mufassal. Inspect `social_videos` in Supabase. A separate Gemini pass rewrites the academic topic and a second check screens it. The worker generates a new illustrated answer and synthetic narration. It never reads the old `board_videos` queue. Screening can miss personal information or incorrect answers. Review private test outputs before enabling public automation. Sensitive, ambiguous or failed requests can be skipped. Repeated identical rewritten topics share one job.
3. Check all queued rows before starting. Set `SOCIAL_WORKER=on`. Open [MoviyDaftar videos](https://github.com/BakhtiyorRustamov/quvnoqtest.uz/actions/workflows/social-videos.yml) → Run workflow → main. Up to three queued jobs run per attempt. Check YouTube Studio and the saved YouTube ID. Test a new main lesson recording as well.
4. When ready set `YT_PRIVACY=public` and `IG_PUBLISH=on`. These settings apply to pending and future jobs. Finished private tests stay private and are not reposted to Instagram. Check the first new public video on both platforms. No historical videos are imported.

## Monitoring and stopping

- The schedule requests a run every 15 minutes. GitHub can delay runs or disable schedules after 60 days of inactivity in a public repository. Check [Actions](https://github.com/BakhtiyorRustamov/quvnoqtest.uz/actions) for disabled or failed runs.
- Each eligible question adds AI and voice usage. Watch Google quotas, GitHub Actions usage, Supabase bandwidth and social upload limits. A backlog builds when arrivals exceed throughput.
- Supabase Table Editor → social_videos shows state, attempts, last_error and platform IDs. Preparation failures retry up to three attempts. An uncertain upload moves to review. Check both accounts before retrying. Fill in any missing ID for a video already posted. To retry missing destinations only, clear pending and lease to NULL, reset attempts to 0, set available_at to now and state to queued. Keep successful IDs.
- To pause, set SOCIAL_WORKER to off and cancel active runs. To stop new jobs, switch SOCIAL_VIDEO_QUEUE to off and redeploy Vercel. Cancelled uploads may require reconciliation.
