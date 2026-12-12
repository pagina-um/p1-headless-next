# Digital magazines

The PDF remains in the WordPress media library / existing PÁGINA UM S3 bucket. It is never proxied through Vercel or committed to Git. The first approved issue is seeded in src/revistas/seed.ts and its cover is extracted from the approved PDF.

Public archive: /revistas; permanent issue page: /revistas/001.
Editor: /admin/revistas (main admin credentials; validate the PDF, then publish). The archive uses an independent Redis hash, one entry per issue. Corrections retain the number and dates. The homepage grid is not changed automatically: add the static block "Revista Semanal" in /admin, position it, set mobile priority, and save the layout. After that it automatically presents the latest published issue.

For subsequent issues: upload the final PDF to WordPress, copy its public URL, enter the issue details and publish. The administrator looks for the WordPress preview and offers an optional cover upload. Only the small cover thumbnail and catalogue metadata are stored in Redis if no remote thumbnail is used. PDF traffic is served directly from the existing storage. No new storage service or package dependency.
