# The Space

A lightweight, self-contained static website for thespace.vip consisting of the artwork and a bilingual Hebrew/Arabic donation menu. No framework, dependencies, or build step is needed.

## Deploy to Cloudflare Pages (recommended)

In the Cloudflare dashboard, create a Pages project and connect this GitHub repository.

- Production branch: main
- Framework preset: None
- Build command: exit 0
- Build output directory: docs

After deploying, add thespace.vip as a custom domain to the Pages project. Remove only conflicting DNS records from the previous hosting provider if needed. Do not remove unrelated DNS records.

Cloudflare serves the 302 redirects in docs/_redirects, and pushes to main trigger deployments.

Documentation: https://developers.cloudflare.com/pages/framework-guides/deploy-anything/

## Alternative: GitHub Pages

In repository Settings > Pages select Deploy from a branch, main, /docs. Configure the custom domain if desired. GitHub Pages uses the individual redirect HTML files rather than docs/_redirects; those are client-side redirects, not HTTP 302 redirects.

## Local preview

Run python3 -m http.server --directory docs 8000, then open http://localhost:8000.

## Links

- /member - monthly membership
- /entry - one-time entry
- /one - one-time donation

Edit the Drove destination in both docs/_redirects and the matching redirect HTML file when changing a donation URL.
