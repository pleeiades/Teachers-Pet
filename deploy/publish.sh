#!/usr/bin/env bash
# Copies dist/ to the site made by an AWS stack: deploy/publish.sh teachers-pet-test
# The site works after every step, so stopping part way is safe.
set -euo pipefail

output() {
  aws cloudformation describe-stacks --stack-name "$STACK" --output text \
    --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue"
}
STACK=$1
BUCKET=$(output BucketName)
DISTRIBUTION=$(output DistributionId)
URL=$(output Url)

# 1. Files with a hash in their name. A changed file gets a new name, so browsers can keep these.
aws s3 sync dist/assets "s3://$BUCKET/assets" --size-only --no-progress \
  --cache-control 'public, max-age=31536000, immutable'

# 2. Files that keep their name, which switches people to the new version. Browsers check these each
#    time. Always copied, because sync can miss a change that leaves the size the same.
aws s3 cp dist "s3://$BUCKET" --recursive --no-progress --cache-control 'no-cache' \
  --exclude 'assets/*' --exclude '*.webmanifest'
aws s3 cp dist "s3://$BUCKET" --recursive --no-progress --cache-control 'no-cache' \
  --exclude '*' --include '*.webmanifest' --content-type application/manifest+json

# 3. Clear CloudFront's copies of the files that keep their name. The picture library stays cached.
PATHS=$(cd dist && find . -type f -not -path './assets/*' | sed 's/^\.//')
# shellcheck disable=SC2086 # one argument for each path
INVALIDATION=$(aws cloudfront create-invalidation --distribution-id "$DISTRIBUTION" --paths / $PATHS \
  --query Invalidation.Id --output text)
aws cloudfront wait invalidation-completed --distribution-id "$DISTRIBUTION" --id "$INVALIDATION"

# 4. Remove files the new version doesn't have.
aws s3 sync dist "s3://$BUCKET" --size-only --delete --no-progress

echo "url=$URL" >> "${GITHUB_OUTPUT:-/dev/stdout}"
