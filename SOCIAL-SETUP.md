# Connect MoviyDaftar videos

Go to [Admin](https://www.moviydaftar.uz/admin), sign in, and click **Videos**. Each account starts automatic public uploads when connected. You can start with YouTube alone.

## YouTube

1. Open [Google Auth Platform](https://console.cloud.google.com/auth/overview?project=gen-lang-client-0677504679). Enter **MoviyDaftar**, keep the selected email, choose **External**, enter the same contact email, and finish creating the app.
2. [Enable YouTube Data API v3](https://console.cloud.google.com/apis/library/youtube.googleapis.com?project=gen-lang-client-0677504679). If you see Manage, it is already enabled.
3. Under [Audience](https://console.cloud.google.com/auth/audience?project=gen-lang-client-0677504679) → Test users, add the Google email that controls **@moviydaftaruz** if the project is in Testing.
4. Open [Clients](https://console.cloud.google.com/auth/clients?project=gen-lang-client-0677504679) → Create client → **Web application**. Name it **MoviyDaftar**. Leave JavaScript origins empty. Under **Authorized redirect URIs** add this exact address without a trailing slash.

   `https://www.moviydaftar.uz/admin/videos`

5. Click Create and download the JSON immediately. In [Videos](https://www.moviydaftar.uz/admin/videos), select that file, choose the audience and click **Connect YouTube**. Choose **@moviydaftaruz** and allow channel lookup and uploads. Keep the file private.
6. Check for **Connected**. If Google reports insufficient scopes, in Google Auth Platform → Data Access add YouTube Data API v3 scopes ending in `youtube.upload` and `youtube.readonly`. Testing authorization usually expires after seven days. For continuous access finish Google's applicable production requirements, then reconnect.

The audience selection covers all uploads. [Choose the correct YouTube audience](https://support.google.com/youtube/answer/9528076). For mixed audiences, check each video in Studio. YouTube controls final visibility and processing.

## Instagram

1. Open **@moviydaftar** → Edit profile → Facebook → Connect. Choose the Moviydaftar Facebook Page. Use a professional Instagram account.
2. In [Meta for Developers](https://developers.facebook.com/apps/) choose Create app. Choose the Instagram publishing use case **with Facebook Login**, enter MoviyDaftar and your email, and finish setup. Use a Facebook account that manages the Page and has access to the developer app.
3. Open [Graph API Explorer](https://developers.facebook.com/tools/explorer/). Select your app and **Get User Access Token**. Add these permissions.

   `pages_show_list`, `pages_read_engagement`, `instagram_basic`, `instagram_content_publish`

4. Click **Generate Access Token** and grant the app access to your Page. If available, use [Meta's token debugger](https://developers.facebook.com/tools/debug/accesstoken/) to extend the user token. Paste the token into [Videos](https://www.moviydaftar.uz/admin/videos) → **Connect Instagram**. The site finds the Page and Instagram ID. Reconnect if access expires.

## What happens next

New main lesson recordings and eligible rewritten school questions enter the queue once a channel is connected. AI screening may omit or misclassify a question. AI and voice calls can incur costs. Every 15 minutes [GitHub Actions](https://github.com/BakhtiyorRustamov/quvnoqtest.uz/actions/workflows/social-videos.yml) checks for work and processes up to three jobs. GitHub may delay scheduled runs or disable them after extended repository inactivity.

Check **Recent videos** for results. Disconnect an account to stop future uploads to it. In-flight uploads may finish. Reconnecting can resume unfinished jobs. Finished videos are not automatically reposted. Check the destination before retrying uncertain uploads marked for review.

No terminal, OAuth Playground, GitHub secrets, publishing variables or database setup is needed. The workflow uses GitHub identity, and the production server stores encrypted channel credentials. Never send the JSON or tokens in chat.
