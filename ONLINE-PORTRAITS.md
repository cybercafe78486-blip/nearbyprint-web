# Online portrait setup

Local tools continue without an API account. Only enable paid edits after agreeing a budget and customer consent procedure.

1. In the existing Vercel project's Production environment, set OPENAI_API_KEY as a sensitive server-only variable for an OpenAI API project with paid image editing access. Do not use a VITE_ prefix. The server uses the existing Supabase URL and public key. OPENAI_SHOP_ID defaults to bihar. Verify shop ownership and prevent unauthorized reassignment before enabling.
2. For guest phones, review and run supabase_portrait_codes.sql once in the same Supabase project. This adds a private ticket table and two RPCs. Verify the owner can issue and guests can only redeem. No service role key is required. A new ticket invalidates the previous unused one. Expired records are cleaned on the next issue.
3. Redeploy Production. Check /api/portrait?shop=bihar for enabled. Sign in at /shop-panel, open Counter overview and issue a private 5-minute approval QR per customer. The owner may also use the signed-in browser's /upload?shop=bihar directly. Treat each QR as payment authorization. Do not post it publicly. A failed service call may consume the grant. No automatic paid retries.
4. Consent is per request. The browser re-encodes the original photo as a JPEG up to 1536 px on its longest side. The server sends it to OpenAI for a single edit. No permanent photo is saved by this endpoint. Review provider retention and local privacy requirements before rollout. Review the generated face and document rules before using any edit. Local tools remain available.
5. Use a non-customer test photo to verify the paid call, compare, download, rejection of a reused ticket and account charges. Remove the key and redeploy to disable.

## Photoroom background removal

Set the sensitive Production variable PHOTOROOM_API_KEY in Vercel and redeploy. PHOTOROOM_SHOP_ID is optional and defaults to the same shop used above. The same shop approval QR authorizes one paid edit. A signed-in shop owner may use the tool without a QR. The portal requests consent before sending a portrait for background removal, then applies the chosen background colour locally to the returned PNG.
