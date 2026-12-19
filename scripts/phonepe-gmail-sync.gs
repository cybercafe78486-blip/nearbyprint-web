/**
 * NearbyPrint — PhonePe Business Gmail -> Supabase Auto Supporter Sync
 *
 * Setup (2 minutes):
 * 1. Open https://script.google.com and create a New Project.
 * 2. Paste this entire file and replace SYNC_SECRET with the exact secret
 *    you put in `public.app_secrets` (`phonepe_sync_secret`) in Supabase.
 * 3. Save, click Run -> `syncPhonePeDonations` once to grant Gmail permissions.
 * 4. Go to Triggers (clock icon on left) -> Add Trigger:
 *    - Function: syncPhonePeDonations
 *    - Event source: Time-driven
 *    - Type: Minutes timer -> Every minute
 */

const SUPABASE_URL = 'https://xxabrfeoskaiwhldqhyc.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_EPME-m5k1dF6n8atFFlpXQ_Dx4UVNtb';
const SYNC_SECRET = 'CHANGE_ME_PHONEPE_SYNC_SECRET';
const PROCESSED_LABEL_NAME = 'NearbyPrint-Synced';

function getOrCreateLabel_(name) {
  let label = GmailApp.getUserLabelByName(name);
  if (!label) {
    label = GmailApp.createLabel(name);
  }
  return label;
}

function syncPhonePeDonations() {
  const label = getOrCreateLabel_(PROCESSED_LABEL_NAME);
  // Search recent PhonePe Business payment emails not yet labeled
  const query = 'from:noreply@phonepe.com "Received" "Successful" -label:' + PROCESSED_LABEL_NAME + ' newer_than:2d';
  const threads = GmailApp.search(query, 0, 20);

  for (let i = 0; i < threads.length; i++) {
    const thread = threads[i];
    const messages = thread.getMessages();
    let allSucceeded = true;

    for (let j = 0; j < messages.length; j++) {
      const msg = messages[j];
      const body = msg.getPlainBody() || msg.getBody().replace(/<[^>]+>/g, ' ');
      const normalized = body.replace(/\s+/g, ' ').trim();

      // Only process Successful Received payments
      if (!/Txn\.\s*Status\s*:\s*Successful/i.test(normalized)) {
        continue;
      }

      const amountMatch = normalized.match(/Received\s*(?:₹|Rs\.?|INR)?\s*([0-9,]+(?:\.[0-9]+)?)/i);
      const txnMatch = normalized.match(/Txn\.\s*ID\s*[:\s]+([A-Za-z0-9]+)/i);
      const paidByMatch = normalized.match(/Paid\s*By\s*[:\s]+(.+?)(?=\s+Txn\.\s*Status|\s+Hi\b|$)/i);

      if (!amountMatch || !txnMatch) {
        continue;
      }

      const amount = Number(amountMatch[1].replace(/,/g, ''));
      const txnId = txnMatch[1].trim();
      const paidBy = paidByMatch ? paidByMatch[1].trim() : '';
      const emailTime = msg.getDate().toISOString();

      const payload = {
        p_secret: SYNC_SECRET,
        p_txn_id: txnId,
        p_amount: amount,
        p_paid_by: paidBy,
        p_email_time: emailTime,
      };

      const res = UrlFetchApp.fetch(SUPABASE_URL + '/rest/v1/rpc/ingest_phonepe_donation', {
        method: 'post',
        contentType: 'application/json',
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: 'Bearer ' + SUPABASE_ANON_KEY,
        },
        payload: JSON.stringify(payload),
        muteHttpExceptions: true,
      });

      const code = res.getResponseCode();
      if (code < 200 || code >= 300) {
        allSucceeded = false;
        Logger.log('Sync failed for ' + txnId + ': ' + code + ' ' + res.getContentText());
      } else {
        Logger.log('Synced ' + txnId + ': ' + res.getContentText());
      }
    }

    if (allSucceeded) {
      thread.addLabel(label);
    }
  }
}
