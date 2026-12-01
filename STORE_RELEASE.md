# Publishing ZassFood to Google Play and the App Store

This guide takes the app from this repo to a live listing on both stores. It
is written for this project specifically: Expo SDK 57, EAS Build and Submit,
and the three build profiles already defined in `eas.json` and
`app.config.ts`.

| Profile       | Package / bundle ID              | Used for                                  |
| ------------- | -------------------------------- | ----------------------------------------- |
| `development` | `com.zasstech.zassfood.dev`      | Dev client on your own phone              |
| `preview`     | `com.zasstech.zassfood.preview`  | Internal testers (APK / ad hoc)           |
| `production`  | `com.zasstech.zassfood.app`      | **The store build. Only this one ships.** |

Google Play locks the package name on the **first upload**, so
`com.zasstech.zassfood.app` can never change after that. The iOS bundle ID is the
same string.

| Thing                  | Value                                              |
| ---------------------- | -------------------------------------------------- |
| App name               | ZassFood                                           |
| API                    | `https://api.zassfood.zasstech.com/api/v1`         |
| Socket.IO              | `https://api.zassfood.zasstech.com`                |
| Privacy policy         | `https://zassfood.zasstech.com/privacy`            |
| Terms                  | `https://zassfood.zasstech.com/terms`              |
| Account deletion (web) | `https://zassfood.zasstech.com/delete-account`     |
| Deep-link scheme       | `zassfood://`                                      |
| EAS account            | `zasstech`                                         |

You do not need a Mac. EAS builds and signs the iOS app in the cloud.

---

## 0. Before the first submission

Both stores reject the app, or hold it in review, until these are true.

- [x] **In-app account deletion.** Profile → *Delete account* for customers,
      vendors and riders (`src/app/delete-account.tsx`).
- [ ] **Public deletion page** live at
      `https://zassfood.zasstech.com/delete-account`. Google requires a web
      URL that works without installing the app.
- [ ] **Production API over HTTPS** at `api.zassfood.zasstech.com` with a
      valid certificate. The production build blocks plain `http://`
      (`ALLOW_CLEARTEXT` in `app.config.ts`).
- [ ] **Privacy policy** live at `https://zassfood.zasstech.com/privacy`, and
      it mentions background location for riders, camera (QR scan), photo
      uploads, push notifications, and what is shared with vendors and riders.
- [x] **Background location notice.** Riders see the app's own notice before
      Android asks for background location (`src/lib/rider-location.ts`).
- [ ] **Demo accounts** on the production API: one customer, one vendor owner
      with an active business and a menu, one approved rider. Write the
      logins down; both stores ask for them.

App Store only: vendors pay the platform fee by bank or wallet transfer
outside the app (`vendor/billing.tsx`). Food ordering is exempt from In-App
Purchase, and a B2B listing fee is usually accepted, but explain it in the
review notes (2.8). If Apple still objects, hide the billing screen on iOS.

---

## 1. One-time setup (shared by both stores)

### 1.1 Accounts

| Account                 | Cost            | Notes |
| ----------------------- | --------------- | ----- |
| Expo (expo.dev)         | Free tier works | Holds the EAS project, builds and signing credentials |
| Google Play Console     | USD 25 once     | Already created. It is a **personal** account, so the closed test in 3.8 is required |
| Apple Developer Program | USD 99 / year   | An organization account needs a D-U-N-S number (free, 1–2 weeks) |

### 1.2 Firebase: add the new package names (push notifications)

`google-services.json` must list the package being built. Without a match,
the build still succeeds but **push notifications are switched off** (the
build log shows a warning from `plugins/google-services-file.js`).

1. Firebase console → your project → *Project settings* → *Your apps* →
   **Add app** → Android. Add all three:
   - `com.zasstech.zassfood.app`
   - `com.zasstech.zassfood.preview`
   - `com.zasstech.zassfood.dev`
2. Download `google-services.json` again and replace the one in the repo
   root. Check it:

   ```bash
   grep package_name google-services.json
   ```

   All three `com.zasstech.zassfood…` names must be listed.
3. Done: the app now uses the Firebase project **`zassfood-813ad`**. The old
   `zass-deliver` project is no longer used.
4. **The API must send through the same project.** In the production API's
   `.env` (`/var/www/zassfood-api`), set `FCM_PROJECT_ID=zassfood-813ad`,
   plus `FCM_CLIENT_EMAIL` and `FCM_PRIVATE_KEY` from a service-account key
   of that project: Firebase console → *Project settings* → *Service
   accounts* → **Generate new private key**. Restart the API. If these
   point at another project, or are empty, the app registers for push but
   no notification ever arrives.

### 1.3 Link the project to EAS

```bash
cd /var/www/zassfood-mob
npm install -g eas-cli
eas login            # account: zasstech
eas init             # choose the zasstech account; creates the "zassfood" project
```

Done: the project is `@zasstech/zassfood`, ID
`74eaa4e5-5cbd-4cd4-9246-2fed3850421b`. `eas init` ends with "Cannot
automatically write to dynamic config". That is expected, because
`app.config.ts` is dynamic. The ID is set as the default in `app.config.ts`
instead, and is also in `.env`. Check with `eas project:info`.

### 1.4 Production environment variables on EAS

`.env` is gitignored, so cloud builds never see it. Put the production values
into the EAS `production` environment:

Done for `production`:

```bash
eas env:list --environment production
# EAS_PROJECT_ID=74eaa4e5-5cbd-4cd4-9246-2fed3850421b
# EXPO_PUBLIC_API_URL=https://api.zassfood.zasstech.com/api/v1
# EXPO_PUBLIC_SOCKET_URL=https://api.zassfood.zasstech.com
```

To add or change one (`env:create` is deprecated, so use `env:set`):

```bash
eas env:set --environment production --name EXPO_PUBLIC_API_URL \
  --value https://api.zassfood.zasstech.com/api/v1 --visibility plaintext
```

Do the same for the `preview` environment if you build preview APKs on EAS.

### 1.5 Pre-flight checks

```bash
npm run typecheck
npm run lint
npm run doctor       # expo-doctor: dependency and config problems
```

Then confirm:
- `version` in `app.config.ts` is what users should see (`1.0.0`). The build
  number (`versionCode`) is handled for you: `appVersionSource: remote` and
  `autoIncrement: true` in `eas.json`.
- `assets/images/icon.png` is 1024×1024 with **no transparency**.
- A `preview` build has been tested against the production API on a real
  phone, for all three roles.

If you build locally (`npx expo run:android`), regenerate the native folder
after the package rename: `npx expo prebuild --clean`. The old dev build
(`com.zassdeliver.app.dev`) stays on your phone as a separate app; uninstall
it.

---

## 2. Apple App Store

### 2.1 Create the app record

1. **App Store Connect** → *Apps* → **+** → *New App*.
   - Platform: iOS
   - Name: `ZassFood`
   - Primary language: English
   - Bundle ID: `com.zasstech.zassfood.app`. If it isn't in the list yet, EAS
     registers it on the first build (2.2); come back afterwards.
   - SKU: `zassfood-ios`
2. Copy the app's **Apple ID** (a number, under *App Information*). This is
   the `ascAppId`.

### 2.2 Build

```bash
EAS_BUILD_PROFILE=production eas build --platform ios --profile production
```

The first time, EAS asks you to sign in to Apple. Let it generate and manage
the **distribution certificate**, **provisioning profile** and **push
notification key** (needed by `expo-notifications`).

### 2.3 Upload to App Store Connect

Add the iOS submit config to `eas.json` once:

```json
"submit": {
  "production": {
    "android": { "track": "internal" },
    "ios": { "ascAppId": "<the Apple ID number from 2.1>" }
  }
}
```

Then:

```bash
eas submit --platform ios --profile production --latest
```

Apple's processing takes 5–30 minutes. The build then shows under
*TestFlight*.

### 2.4 TestFlight

1. Answer the **export compliance** question: the app only uses standard
   HTTPS, so "None of the algorithms mentioned". To skip it on future builds,
   add `ITSAppUsesNonExemptEncryption: false` to `ios.infoPlist`.
2. Add internal testers, install through the TestFlight app, and run through
   all three roles.

### 2.5 App Privacy (nutrition labels)

| Data type                       | Linked to user | Purpose |
| ------------------------------- | -------------- | ------- |
| Name, phone number, email       | Yes            | App functionality |
| Precise location                | Yes            | App functionality (delivery address, rider tracking) |
| Photos                          | Yes            | App functionality (profile, menu images) |
| Purchase history (orders)       | Yes            | App functionality |
| User ID, device ID (push token) | Yes            | App functionality |

Not used for tracking.

### 2.6 Store listing

- **Screenshots**: 6.9" iPhone (1320×2868), 3–10. No iPad
  (`supportsTablet: false`).
- Description, keywords (100 characters), **Support URL**,
  **Privacy Policy URL** `https://zassfood.zasstech.com/privacy`.
- Category: Food & Drink. Age rating: questionnaire (should be 4+). Price:
  Free.

### 2.7 Background location

`UIBackgroundModes: location` and "Always" permission get extra scrutiny.
Only riders are asked, and only when they go online for a run.

### 2.8 App Review information

- **Sign-in required**: yes. Customer login in the fields; vendor and rider
  logins in Notes.
- **Notes**:

> ZassFood is a food delivery marketplace with three roles: customer,
> food business (vendor) and rider. Demo accounts for each are provided.
> Customers pay the business directly (cash or bank/wallet transfer). No
> payment is processed in the app. Background location is used only by riders
> during an active delivery, so customers can track their order. Businesses
> pay ZassFood a monthly business service fee by bank transfer outside the
> app. This is a B2B charge for listing on the platform and unlocks no
> consumer digital content.

### 2.9 Submit

Pick the build → **Add for Review** → **Submit to App Review**. Usually 1–3
days.

### 2.10 Common rejections

| Reason | Fix |
| ------ | --- |
| 2.1 crash, or reviewer can't log in | Production API up, demo accounts working |
| 5.1.1 vague permission strings | Say what the data is used for and who sees it |
| 2.5.4 background location not justified | 2.7 + the review notes |
| 3.1.1 external payment | Section 0 + the review notes |
| 4.2 minimum functionality | Live businesses in the reviewer's area, or say in the notes that it serves Pakistan only |

---

## 3. Google Play Store

The Play Console app **ZassFood** is already created. Follow these steps in
order.

### 3.1 Build the app bundle

```bash
cd /var/www/zassfood-mob
npm run typecheck
EAS_BUILD_PROFILE=production eas build --platform android --profile production
```

- When asked about a keystore, answer **Generate a new Android Keystore**.
- In the build log, check that `google-services.json` was **not** skipped
  (no "building without push" warning). If it was, finish 1.2 first.
- Back up the keystore: `eas credentials -p android` → *production* →
  *Download keystore*. Store it somewhere safe. Losing it means you can't
  ship updates without contacting Google.
- The output is an `.aab`. Download it from the build page on expo.dev.

### 3.2 First upload: internal testing (manual)

The Play API can't create the first release, so this one is by hand.

1. Play Console → **Test and release → Testing → Internal testing**.
2. *Testers* tab → create an email list with your own Gmail → *Save*.
3. *Releases* tab → **Create new release**.
4. Accept **Play App Signing** (Google manages the app signing key).
5. Upload the `.aab`. Play reads the package name from it and confirms
   `com.zasstech.zassfood.app`. From now on that name is fixed.
6. Release name e.g. `1.0.0 (1)`, add release notes → *Next* → *Save and
   publish*.
7. Copy the **opt-in link** from the Testers tab, open it on your phone,
   accept, and install ZassFood from Play.
8. Test all three roles against the live API: login, ordering, push
   notifications, rider going online and live tracking.

### 3.3 Automate later uploads with `eas submit` (optional, recommended)

1. Google Cloud Console → *IAM & Admin* → *Service accounts* → **Create**.
   Then *Keys* → *Add key* → JSON.
2. Enable the **Google Play Android Developer API** in that Cloud project.
3. Play Console → **Users and permissions** → *Invite new users* → the
   service account's email → *App permissions* → ZassFood → grant release
   permissions.
4. Save the key as `google-service-account.json` in the repo root and add it
   to `.gitignore`.
5. In `eas.json`:

   ```json
   "submit": {
     "production": {
       "android": {
         "track": "internal",
         "serviceAccountKeyPath": "./google-service-account.json"
       }
     }
   }
   ```

6. From then on, one command builds and uploads to the internal track:

   ```bash
   EAS_BUILD_PROFILE=production eas build --platform android --profile production --auto-submit
   ```

### 3.4 App content (Dashboard → *Finish setting up your app* → View tasks)

Every item must be complete before closed testing can start.

| Section | What to enter |
| ------- | ------------- |
| **Privacy policy** | `https://zassfood.zasstech.com/privacy` |
| **App access** | "All or some functionality is restricted". Add the customer, vendor and rider demo logins with short instructions |
| **Ads** | No ads |
| **Content rating** | IARC questionnaire, category "Utility, productivity, communication or other". No violence, gambling or user-generated public content |
| **Target audience** | 18+ (keeps you out of the Families policy) |
| **News app** | No |
| **Data safety** | See 3.5 |
| **Account deletion** | In-app: Profile → Delete account. Web: `https://zassfood.zasstech.com/delete-account` |
| **Government apps** | No |
| **Financial features** | None |
| **Health** | None |
| **Location permissions** | See 3.6 |
| **Foreground service** | See 3.6 |

### 3.5 Data safety form

- Collects or shares data: **Yes**. Encrypted in transit: **Yes**. Users can
  request deletion: **Yes**.

| Data | Collected | Shared | Purpose |
| ---- | --------- | ------ | ------- |
| Name, email, phone number | Yes | Yes (with the vendor/rider handling the order) | App functionality, account management |
| Precise location | Yes | Yes (rider → customer during delivery) | App functionality |
| Photos | Yes | No | App functionality (profile, menu images) |
| Purchase history | Yes | Yes (with the vendor) | App functionality |
| Device or other IDs (push token) | Yes | No | App functionality |

### 3.6 Sensitive permission declarations

- **Location (`ACCESS_BACKGROUND_LOCATION`)**
  - Use: "Riders share their live location with the customer during an active
    delivery, including when the screen is off. Customers and vendors never
    get background location."
  - **Video** (YouTube, unlisted, under 30 s if possible): rider goes online →
    ZassFood's own notice → Android permission prompt ("Allow all the time")
    → the foreground-service notification → the customer screen showing the
    rider moving.
- **Foreground service (`FOREGROUND_SERVICE_LOCATION`)**: type *Location*,
  same reason, same video link.
- **Camera**: no form. Requested only when scanning a QR code.

### 3.7 Store listing (Grow users → Store presence → Main store listing)

| Field | Value |
| ----- | ----- |
| App name | ZassFood (max 30 characters) |
| Short description | Max 80 characters, e.g. "Order food from local restaurants and track your rider live." |
| Full description | Max 4000 characters. Customers, vendors and riders in one app |
| App icon | 512×512 PNG, made from `assets/images/icon.png` |
| Feature graphic | 1024×500 PNG/JPG |
| Phone screenshots | At least 2 (4–8 recommended), 9:16, 1080×1920 works |
| Category | Food & Drink |
| Contact | Email (required), website `https://zassfood.zasstech.com` |

Store settings: App, **Food & Drink**, add tags.

### 3.8 Closed testing (required for personal accounts)

Personal developer accounts must run a closed test with **at least 12 testers
opted in for 14 days in a row** before they can apply for production.

1. **Test and release → Testing → Closed testing → Create track** (or use
   the default *Alpha* track).
2. *Countries/regions*: Pakistan.
3. *Testers*: an email list with **at least 12 Gmail addresses** (15–20 is
   safer, in case someone drops out).
4. *Create new release* → **Add from library** → pick the build from internal
   testing → *Save and publish*. This first closed release goes through a
   short Google review (hours to a few days).
5. Send testers the **opt-in link**. Each tester must open it, tap *Become a
   tester*, and install ZassFood from Play.
6. Keep them opted in for **14 consecutive days**. Ask them to use the app
   and send feedback. Ship at least one update during the test (3.10) so
   there is something to show Google.

### 3.9 Apply for production access

After 14 days, Dashboard → **Apply for access to production**. Answer:
- how you recruited testers and how they used the app
- what feedback you got and what you changed
- why the app is ready for production

Approval usually takes up to 7 days.

### 3.10 Go live

1. **Test and release → Production → Create new release** → *Add from
   library* → the tested build.
2. Countries: Pakistan.
3. Release notes → *Next* → staged rollout (e.g. 20%) → **Send for review**.

The first production review usually takes 1–7 days. Background location can
add time.

---

## 4. Shipping updates

### JS-only changes: over the air, no store review

`expo-updates` uses `runtimeVersion: { policy: "appVersion" }`. Any change
that only touches JS and assets can go out as an update:

```bash
eas update --channel production --message "Fix cart total rounding"
```

Installed apps pick it up on their next launch or two.

### Native changes: new store build

Needed when you add or upgrade a native module, change `app.config.ts`
(permissions, plugins, icons) or upgrade the Expo SDK.

1. Bump `version` in `app.config.ts` (e.g. `1.0.0` → `1.1.0`). With the
   `appVersion` runtime policy, this also stops old binaries from receiving
   JS they can't run.
2. Build and submit:

   ```bash
   EAS_BUILD_PROFILE=production eas build --platform android --profile production --auto-submit
   EAS_BUILD_PROFILE=production eas build --platform ios --profile production --auto-submit
   ```

3. Android: promote from internal → closed → production in the Play Console.
   iOS: create the new version in App Store Connect, attach the build, submit
   for review.

---

## 5. Checklist

**Before the first build**
- [ ] Firebase has `com.zasstech.zassfood.app` (+ `.preview`, `.dev`) and
      `google-services.json` is re-downloaded (1.2)
- [ ] `eas init` done, project ID in `.env` and EAS production env (1.3, 1.4)
- [ ] API live on HTTPS, privacy and delete-account pages live (0)
- [ ] Demo accounts for customer, vendor and rider on production (0)

**Google**
- [ ] Production `.aab` built, keystore backed up (3.1)
- [ ] First release uploaded to internal testing, Play App Signing on (3.2)
- [ ] Service account for `eas submit` (3.3)
- [ ] App content complete: access, ads, rating, audience, data safety,
      account deletion (3.4, 3.5)
- [ ] Background location + foreground service declarations with video (3.6)
- [ ] Store listing assets (3.7)
- [ ] Closed test: 12+ testers × 14 days (3.8)
- [ ] Production access approved (3.9)
- [ ] Production release sent for review (3.10)

**Apple**
- [ ] App record + `ascAppId` in `eas.json`
- [ ] Build → submit → TestFlight run-through
- [ ] Export compliance, App Privacy, age rating
- [ ] Screenshots, description, URLs
- [ ] Review notes (external vendor fee, background location)
