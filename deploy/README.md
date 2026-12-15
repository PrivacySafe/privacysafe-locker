# Installer and operational notes

Run `python3 install.py` in the repository root. Choose `native` or `docker`. The wizard writes to `deploy/generated` (or `--output DIR`) rather than replacing an existing live service. Run `python3 install.py --help` for non-interactive settings.

**Native GNU/Linux**: supports Debian/Ubuntu/Trisquel, Fedora/RHEL/Alma/Rocky, and Alpine via systemd when available (Alpine usually uses OpenRC instead; a manual startup command is provided). Node.js 20+ and npm must be installed and updated separately. Run `python3 install.py` (choose locations with `--prefix` and `--data-dir`; defaults `/opt/privacysafe-locker` and `/var/lib/privacysafe-locker`), then `sudo sh deploy/apply-native.sh deploy/generated --apply`. It takes every path from the generated `server.conf` and `install-paths.env`, creates the private data folders (a randomly named folder per deployment, mode 0700, owned by the unprivileged `locker` user), installs the pinned packages with `npm ci`, and installs the generated systemd unit where supported. There is no browser-side configuration file. The generated README includes per-host commands.

**Docker**: copy generated `config/` and `data/` into `deploy/` and run `docker compose -f deploy/docker-compose.yml up -d --build`. Bind the reverse proxy only to loopback. Change the image tag after testing runtime compatibility. No TLS termination occurs inside the container.

**Cleanup**: built-in sweeping continues. Docker cron uses a one-shot container, not `exec`, and therefore can run even if the Locker application process has stopped (Docker Engine and the image must remain available). External cron is *optional and independent*, and calls the SAME `locker-cleanup.js` using the configured size/retention rather than duplicated hard-coded values. Generate a cron entry with `--external-cleanup`; install it explicitly on the host. Configure `LOCKER_CLEANUP_MINUTES` for the cron cadence. Existing hard-coded expiration cron rules must not run.

**Security**: never store server.conf in the webroot; do not publish the access.secret/delete_key. Keep upload, temp, reservation and account paths outside public assets. The script uses random secrets, but does not authenticate emails. The recognition emojis are a visual cue, not proof of site identity. Upload and share-link functionality needs staging verification before production deployment.

**Fonts**: Stack Sans Text and Inter are bundled in `client/fonts/` (SIL Open Font License 1.1); nothing is downloaded from a font service.
