# PrivacySafe Locker: TLS, Tor and built-in short links

Use `python3 install.py` to generate Docker or native deployment files for nginx or Apache.
The application and short-link resolver are **one Node.js service on the same server**.
Short links are on by default, on the main HTTPS hostname, without extra DNS or TLS (`--disable-short-links` turns them off).
Users may request an opaque short link when creating an encrypted file; the server maps
that code to the ciphertext ID, never the fragment key. This is server-side metadata,
so short links are optional per share and can be disabled by `--disable-short-links`.

For a shorter domain of your own on the **same server**, set `--short-domain example.net`
(or answer the Short link domain question in step 2 of `install.sh`). The installer generates
a second virtual host (`short-nginx.conf.example`, `short-apache.conf.example`) for the domain
and its `www` name: `/` redirects to the Locker (the browser keeps the link's fragment), `/s/`
goes to the **same** Node process, and nothing else is served. Its DNS must point at this
server; `install.sh` checks it and gets the certificate. Onion links never use it.
No redirector, external shortener, analytics provider or second application is required.

When `--tor` is enabled, bootstrap configures the v3 onion service and privacy
headers. Short links viewed on that onion remain on the onion origin and redirect
relatively. No Tor request is intentionally sent to the public HTTPS endpoint.

No analytics or tracking scripts, metrics endpoint, or metrics settings are included.
The application CSP restricts `connect-src` to its own origin. Proxy logs are disabled
by default, subject to OS / infrastructure settings outside the application.

## nginx AI-agent exclusion (default)

Generate and install the complete nginx virtual-host files with `install.py`.
The HTTP-context maps in each generated file are built from the same local
`server/ai-agent-names.json` used by Node. Identifiable agents receive 403 at the
edge before redirects, downloads or application routes, except `/robots.txt`.
The Node middleware remains a second layer. No external lookup or tracking is
introduced. Public HTTPS, optional short HTTPS and onion ingress all carry
robots exclusion headers, restrictive CSP and browser AI Permissions Policy.
The binary download location explicitly retains its own stricter CSP and robots
headers because nginx location-level `add_header` replaces inherited headers.
Keep the full generated files in the nginx `http` context, not inside another
server block. Do not use the legacy download-only snippet as a complete config.
Run `nginx -t` before reloading. To test the edge against a loopback mock backend,
run `python3 deploy/test_nginx_ai_edge.py` (nginx and openssl required). The mock
uses temporary certificates, not production TLS or a real Tor connection.
Regenerate the deployment files whenever updating the bundled agent names.
The policy cannot identify clients disguising their User-Agent as a browser.
