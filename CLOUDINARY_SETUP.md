# Cloudinary production configuration

The website must use the `createCloudinaryUploadSignature` callable Function. Do not put a Cloudinary API secret in browser code and do not restore unsigned browser uploads.

Configure these Firebase Functions parameters for the production project:

- `CLOUDINARY_CLOUD_NAME` — Cloudinary cloud name.
- `CLOUDINARY_API_KEY` — Cloudinary API key (not the API secret).
- `CLOUDINARY_API_SECRET` — Firebase Functions secret containing the Cloudinary API secret.

Example commands, to be run only by an authorized production operator:

```powershell
firebase functions:params:set CLOUDINARY_CLOUD_NAME=<cloud-name> CLOUDINARY_API_KEY=<api-key> --project community-business-network
firebase functions:secrets:set CLOUDINARY_API_SECRET --project community-business-network
```

The callable accepts only `profile`, `business-logo`, `business-gallery`, and `post` categories. It permits JPEG, PNG, WEBP, and GIF files up to 10 MB. Business uploads are checked against the authenticated owner (or an administrator), and generated assets are placed in a UID-specific folder.

The frontend stores the returned `public_id` and `resource_type` alongside the existing URL. Existing Cloudinary assets are not deleted automatically; cleanup requires a separate ownership and reference audit.
