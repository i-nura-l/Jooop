# Sign-up and password emails (custom SMTP)

Supabase's built-in mailer sends at most 2 auth emails per hour per project, which blocks orderer sign-up
as soon as a few people register at once. Jooop sends auth emails through **Resend** instead.

| | Resend Free | Brevo Free (fallback) |
|---|---|---|
| Limit | 100/day, 3,000/month | 300/day |
| Card needed | No | No |
| Notes | Simple DNS, sign in with GitHub | Stricter account review |

100 a day is far above orderer sign-up volume for now. If that changes, Resend Pro or Brevo are drop-in
swaps: only the SMTP host, user and password change.

## 1. Resend: add the domain

1. Sign up at resend.com (GitHub sign-in works).
2. **Domains → Add domain** → `jooop.me`, region **Ireland (eu-west-1)** (closest to the Supabase project in Frankfurt).
3. Resend shows 3 records (DKIM TXT, SPF MX, SPF TXT). Keep the tab open.

## 2. Namecheap: add the DNS records

Namecheap → Domain List → jooop.me → **Advanced DNS** → Host records → **Add new record**.
Leave Mail Settings as they are (no MX record is needed). In **Host**, enter only the part before `.jooop.me`:

| Type | Host | Value |
|---|---|---|
| TXT | `resend._domainkey` | the long `p=...` key (use Resend's copy button) |
| CNAME | `rsend` | `rsend-euw1.forge.rmta.net` (copy from Resend) |
| CNAME | `send` | `send.forge.rmta.net` (copy from Resend) |
| TXT | `_dmarc` | `v=DMARC1; p=none;` |

Resend changed its records in late 2026 (CNAMEs instead of an MX + SPF TXT). Always copy what its domain page shows.
The DMARC record is recommended; Gmail and Yahoo expect one. Start with `p=none`, tighten later.

In Resend press **Verify DNS records**. It usually turns green within minutes, up to a few hours.

## 3. Resend: API key

**API Keys → Create API key**, permission **Sending access**, domain `jooop.me`. Copy it (shown once).

## 4. Supabase: SMTP, rate limit, templates

Dashboard → project **jooop** → **Authentication**:

1. **Emails → SMTP Settings** → Enable custom SMTP:
   - Sender email `no-reply@jooop.me`, sender name `Jooop`
   - Host `smtp.resend.com`, port `465`, username `resend`, password = the Resend API key
   - Minimum interval between emails: leave at 60 seconds (per user)
2. **Rate Limits** → *Rate limit for sending emails* → **30** per hour. Resend's 100/day cap is the real ceiling.
3. **Emails → Templates**: for **Confirm signup**, **Reset password** and **Change email address**, paste the
   subject from `supabase/config.toml` and the body from `supabase/templates/<name>.html`.

Test: open https://jooop.me/cabinet/, create an account with a fresh address, check the email arrives
from `no-reply@jooop.me` and that the link signs you in. Resend → **Emails** shows each delivery.

## Templates

`scripts/build-email-templates.py` builds the three templates. Each holds Russian, Kyrgyz and English copy and
picks one from the user's `lang` metadata, which the cabinet sends at sign-up. Users without it get Russian.
Edit the script, rerun it, and paste the new HTML into the dashboard.
