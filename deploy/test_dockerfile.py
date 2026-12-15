#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""The container installs exactly the pinned packages (lockfile, npm ci, no install scripts), runs
as a non-root user, and never gives that user write access to the application files."""
import os, re, sys
d = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'Dockerfile')).read()
checks = {
    'lockfile copied before install': re.search(r'COPY server/package\.json server/package-lock\.json', d),
    'npm ci with --ignore-scripts': re.search(r'npm ci --omit=dev --ignore-scripts', d) and 'npm install' not in d,
    'base image selectable by digest': 'ARG NODE_IMAGE' in d,
    'runs as a non-root user': re.search(r'^USER node$', d, re.M),
    'application not owned by the service user': not re.search(r'chown[^\n]*/app', d),
}
bad = [k for k, v in checks.items() if not v]
print('Dockerfile checks:', 'OK' if not bad else 'FAILED ' + ', '.join(bad)); sys.exit(1 if bad else 0)
