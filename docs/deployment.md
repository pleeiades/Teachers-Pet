# Checks and deployment

```mermaid
flowchart LR
  pr[Pull request] --> checks[Tests, Security, CodeQL]
  checks -->|merge| main
  main --> again[Same checks again] --> build[Build once]
  build --> test[Test site] --> verify[Compare every file and header]
  verify -->|Approve| live[Live site]
```

## What is checked

| Check | Looks for |
| --- | --- |
| Tests | Lint and type errors, broken storage or backup, broken pages at three screen sizes, accessibility problems, contact with any other site |
| Security | Packages with known serious flaws or bad signatures, passwords and keys, unsafe workflow settings, mistakes in the AWS setup |
| CodeQL | Security mistakes in our own code |

They run on every pull request, and weekly to catch flaws found later. Dependabot offers updates each week,
once a version is seven days old. Security fixes come straight away.

## How publishing is kept safe

- Whoever can publish can run code beside every teacher's saved work, so this path is kept narrow.
- GitHub holds no AWS key. AWS gives it access for up to an hour, only for this repository's `main` branch.
- That access can replace the site's files and nothing else. It can't change the headers, the site or itself.
- The job that signs in to AWS installs no packages.
- After publishing, `deploy/check-site.ts` compares every file and security header on the site with the build.
  The live site isn't touched if the test site fails.
- When merges land close together, only the newest version is published. The older deploy skips that step and
  says so.

## Set up GitHub

1. **Settings > Rules > Rulesets > New ruleset > Import a ruleset**, and choose `.github/rulesets/main.json`.
   Changes to `main` then need a pull request with every check passing.
2. **Settings > Advanced Security**: turn on Dependabot alerts, Dependabot security updates, and secret
   scanning with push protection. Leave CodeQL's default setup off, because `codeql.yml` replaces it.
3. **Settings > Environments**: add `test` and `live`, and limit both to the `main` branch. On `live`, add
   yourself as a required reviewer, and leave "Prevent self-review" off. Without a reviewer, every merge
   goes straight to the live site.

## Set up a site on AWS

Do this once for `test`, in the development account, and later for `live`, in the production account.

1. In the AWS console, switch to **Sydney** and open **CloudFormation > Create stack**.
2. Upload `deploy/site.yaml`. Name the stack `teachers-pet-test` or `teachers-pet-live`, and set `Site` to match.
3. Accept the notice about IAM resources and create the stack. It takes about five minutes.
4. Copy `RoleArn` from the **Outputs** tab into GitHub, under **Settings > Secrets and variables > Actions >
   Variables**, as `TEST_ROLE_ARN` or `LIVE_ROLE_ARN`. It isn't a secret.
5. In GitHub, open **Actions > Deploy**, choose the latest run and select **Re-run all jobs**.

6. Once the ALD boards are in, copy their pictures and [recorded words](picture-library.md) up, using the bucket named `LibraryBucketName` in **Outputs**.
   Releases never touch them, so this is only repeated when the pictures change:

   ```sh
   npm run library
   aws s3 sync library/pictures s3://LIBRARY_BUCKET/library/pictures --content-type image/png --cache-control 'public, max-age=2592000'
   aws s3 sync library/voice s3://LIBRARY_BUCKET/library/voice --content-type audio/mpeg --cache-control 'public, max-age=2592000'
   ```

Until its variable exists, a site is skipped.

**Choose the web address before anyone uses the live site.** Saved work belongs to the address, so changing it
later strands that work. Make a certificate for it in `us-east-1`, then fill in `DomainName` and `CertificateArn`.

**Fill in two files before the live site opens.** `src/app/site.ts` takes its address, or every page says it's a test
site. `src/privacy/contact.ts` takes the privacy contact, or the privacy page says the app is still being tested.

**For the live site, join CloudFront's Free plan** from the distribution's page in the console, so heavy traffic
can't run up a bill. Then update the stack with the `WebAclArn` it made, so later updates keep it. The account
can't be on the AWS Free Tier.

## Change the headers

Change `security-headers.ts` and `deploy/site.yaml` together, then update both stacks by hand before merging.
If they differ, the check after publishing fails.

## Undo a bad release

Revert its pull request on GitHub and merge the revert. The usual checks run, and the old version is published.
