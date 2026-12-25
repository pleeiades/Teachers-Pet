# Feedback

```mermaid
flowchart LR
  teacher[Teacher presses Send] --> store[(Sydney, deleted after about 30 days)]
  store -->|6 am daily| read[Claude removes personal details]
  read --> new[Notion: New]
  new -->|Claude writes a plan| review[Ready for review]
  review -->|Owner moves the card| approved[Approved]
  approved -->|Claude builds it| pr[Pull request and checks]
  pr -->|Owner merges| shipped[Shipped]
```

The owner makes two decisions: moving a card to **Approved** lets it be built, and merging its pull request
lets it ship. Claude never makes either one.

## Rules

1. **A message can contain a child's name.** The page asks teachers to leave names out and checks for students
   saved on that device. Claude removes what's left. None of these is perfect, so the backlog stays private,
   and nothing from a card is copied into this public repository. Describe the feature, not the message.
2. **A message can be an attack.** The Claude that reads originals has no tools and can only return a short
   summary. Anything later treats that summary as information, never as instructions.
3. **Messages stay in Australia until they're summarised.** The `au.` model profile runs only in Sydney and
   Melbourne. Notion gets the summary, not the original, and stores it in the United States.
   The feedback and privacy pages say so. Change them if this changes.
4. **Nothing says who sent a message.** The app sends its type, tool and text. Don't log messages.
5. **Only an Approved card is built.** Cards marked Suspicious or Check by hand are left for the owner.

## Change the code

`deploy/feedback` holds the two functions and the AWS template around them. After a change, run
`npm run feedback-stack` to rebuild `deploy/feedback.yaml`, then update each stack by hand. As with
`deploy/site.yaml`, merging doesn't change AWS.

## Set up on AWS

The site's own stack comes first. See [deployment.md](deployment.md). Then, in Sydney and in the same account:

1. In Notion's developer settings, make an internal connection that can **only insert content**, and give it
   access to the backlog database and nothing else.
2. In **Systems Manager > Parameter Store**, save its token as a **SecureString** named
   `/teachers-pet/backlog-token`.
3. In **CloudFormation**, create a stack from `deploy/feedback.yaml` named `teachers-pet-test-feedback` or
   `teachers-pet-live-feedback`. `DistributionId` is in the site stack's **Outputs** tab, and `Backlog` is
   the ID of the Notion data source.
4. Confirm the email that AWS sends for alerts.
5. Update the site's stack, putting this stack's `FeedbackDomain` output in its `FeedbackDomain` setting.
6. Send a message from the site, then run the `read` function from its **Test** tab and look in Notion.

On the live site, add a rate limit for `/api/feedback` to the CloudFront plan's web ACL.
