# Garage Ace technician invitation and signing

## Result
Give Mike a **Copy technician signup link** action for each contractor agreement. The recipient creates a Garage Ace technician account, confirms their email when required, and automatically opens their own agreement to sign.

The proposed link format is `https://mikesmautorepair.com/tech/join/<private-invitation-token>`. This is a planned format, not a working invitation yet; implementation will generate the real link for a specific contractor.

## Confirmed current behavior
- Garage Ace’s `/login` signup is customer-only; staff accounts are currently created by an admin.
- The Agreements page copies a direct `/tech-agreement/<token>` signing link, without an account-creation step.
- Technician app access already checks for an unsigned agreement and redirects to signing.
- Agreements already preserve versioned wording and block signing until the weekly payment schedule is complete.

## Changes
1. **Invitation from Agreements**
   - Generate an owner/admin-issued, private invitation tied to the contractor’s agreement and email.
   - Add a clearly labeled copy action using the public website address, never the preview address.
   - Require the contractor’s email and a complete payment schedule before issuing the signup invitation. Retain existing direct signing links for compatibility.
   - Allow unused invitations to be revoked or replaced; expired links cannot grant access.

2. **Technician account creation**
   - Open a Garage Ace-branded technician signup screen with the invited email and contractor name.
   - Offer account creation or sign-in for someone who already has an account.
   - Preserve the invitation through email confirmation, sign-in, and refresh. Do not bypass email verification.
   - Show clear recovery states for expired invitations, wrong-email accounts, and interrupted signup.

3. **Automatic agreement handoff**
   - After verified sign-in, securely redeem the invitation, link the account to the invited contractor record and agreement, and assign only the technician role.
   - Automatically open that exact agreement; do not create a duplicate generic agreement.
   - Keep technician work screens unavailable until the contractor signs. After signing, offer **Continue to Garage Ace**.
   - Preserve the existing $50 flat-rate labor-hour terms, weekly Cash App/Venmo payment, no holds, payment schedule, company signature, and frozen signed wording.

## Technical details
- Use an app-owned invitation table with explicit grants and restrictive access policies; only owner/admin can issue or revoke invitations.
- Redeem through server-side validation of the authenticated account, verified email, invitation expiry, and intended agreement. Never grant staff access from a URL flag or user-editable account metadata.
- Store invitation tokens securely and make redemption transactional and repeat-safe. Reject attempts to reassign an agreement or contractor already linked to another account.
- Extend signup return handling without changing ordinary customer signup. Reuse the existing agreement document and versioned signing flow.
- Record the invitation architecture in root `AGENTS.md` during implementation.

## Verification
- Test new-account signup and confirmed-email return through agreement signing, then entry into Garage Ace.
- Test an existing-account invite, refresh/resume, duplicate redemption, wrong email, expired/revoked token, and unsigned access denial.
- Confirm technician-only permissions and no changed contract wording or duplicate agreement.
- Verify phone and desktop layouts, using a test contractor rather than a real customer or technician.

## Delivery
After implementation, provide the place to copy the actual invitation link. Publish the website changes before sending the new link to a contractor.
