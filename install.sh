#!/bin/sh
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# PrivacySafe Locker: install on a fresh server. Supported: Ubuntu 24.04 and 26.04 LTS, Debian 13
# (stable), Debian unstable or testing, and Trisquel 12.
#
#   sudo ./install.sh              guided setup: nine short steps, a review, then the install and its checks
#   sudo ./install.sh --advanced   the same, plus storage ceilings, short links, market prices, packages and firewall scope
#   ./install.sh --plan ...        preview: asks the same questions, shows the plan, changes nothing
#   sudo ./install.sh --domain locker.example.org --email admin@example.org --yes   no questions
#
# Every choice has an option, so an automated install needs no terminal:
#   --test | --production         deployment (default TEST: free access, 25 MB uploads, up to 3 days)
#   --domain NAME  --email ADDR   website address; certificate email (shared with Let's Encrypt only)
#   --www | --no-www              also serve the www alias (default: yes for a bare domain such as
#                                 example.org, no for a subdomain such as locker.example.org)
#   --no-onion                    no Tor onion service (default: on)
#   --support-email ADDR  --privacy-url URL  --abuse-url URL   public information (all optional)
#   --terms-url URL  --security-url URL   terms of service and security policy pages (optional, https)
#   --about-privacysafe           show PrivacySafe's team, ecosystem and newsletter on the About page
#   --no-short-links              turn off short links (default: on; the secret stays in the link fragment)
#   --short-domain NAME           optional: a short domain of your own for links (its DNS must point at
#                                 this server); default: the website address
#   --short-www | --no-short-www  also serve www.NAME for the short domain (default: yes for a bare
#                                 domain such as ex.to, no for a subdomain)
#   --mailing-list-url URL        TEST only: your own mailing-list signup page (https), offered to visitors
#                                 as an optional invitation; Locker never collects email addresses
#   --announce-paid-plans | --no-announce-paid-plans   TEST: show the paid plans as coming soon
#                                 (default: yes with a signup page, no without one)
#   --service-plans FILE          your service plans (made with: python3 deploy/service_plans.py edit FILE);
#                                 default: the recommended plans (step 2 of the guided installation)
#   --abuse-protection dedicated|website   kernel firewall on a dedicated server (default), or
#                                 website-only checks by the web server (shared server, existing firewall)
#   --no-auto-block               administrator blocks only (automatic, expiring blocks are on by default)
#   --abuse-scope locker|host  --abuse-address IP   (advanced; dedicated protection only; an invalid
#                                 address stops the install, it never widens the scope)
#   --max-size N  --retention-hours N  --max-retention-days N  --max-active-uploads N
#   --max-active-downloads N  --max-store-gb N  --max-stored-lockers N   (advanced)
#   --webserver nginx|apache      (default nginx)
#   --prices coingecko|default|none  market prices (optional): CoinGecko (key at a hidden prompt, or
#                                 --coingecko-key-file FILE, a root-only file), another configured provider
#                                 (--price-url, its onion or https address), or none (default)
#   --nginx-packages nginx.org|distro  --tor-packages torproject|distro   (advanced)
#   --auto-reboot [--reboot-time HH:MM]   reboot when an update needs it (off unless chosen; default time 04:30)
#   --no-auto-updates  --no-full-upgrade   (security updates are on by default)
#   --public-address IP           this server's public address behind NAT (for the DNS check)
#   --yes                         no questions, no confirmation   --plan   preview only
# A CoinGecko key never appears in arguments, history or logs.
#
# Before you start: a fresh server, a DNS record for the domain pointing at it, and ports 80
# and 443 open.
set -eu
HERE=$(CDPATH= cd -- "$(dirname "$0")" && pwd)
# Temporary files: private (mktemp, 0700/0600), removed on every exit, including Ctrl+C. A hidden
# prompt interrupted with Ctrl+C gets the terminal's echo back.
TMPS=''
cleanup() { [ "${ECHO_OFF:-0}" = 0 ] || stty echo 2>/dev/null || true; for t in $TMPS; do rm -rf "$t" "$t.err"; done; }
trap 'cleanup' EXIT
trap 'cleanup; trap - EXIT; say ""; say "Stopped. Nothing more was changed."; exit 130' INT TERM HUP
tmpdir() { _t=$(mktemp -d "${TMPDIR:-/tmp}/privacysafe-locker-$2.XXXXXXXX") || die "Cannot create a private temporary folder"; chmod 700 "$_t"; TMPS="$TMPS $_t"; eval "$1=\$_t"; }
die() { printf 'ERROR: %s\n' "$1" >&2; exit 1; }
say() { printf '%s\n' "$1"; }
command -v python3 >/dev/null 2>&1 || die "python3 is required (sudo apt-get install python3), then run this again"

DEPLOY=''; DOMAIN=''; EMAIL=''; WWW=''; ONION=''; SUPPORT=''; MLURL=''; PRIVACY=''; ABUSE=''; SHORT=''; PROTECT=''; AUTOBLOCK=''
SHORTDOM=''; SHORTWWW=''; PLANSFILE=''; ANNOUNCE=''
SUPPORTSET=0; PRIVACYSET=0; ABUSESET=0; TERMS=''; SECURL=''; ABOUTPS=no
WEB=nginx; NGINXPKG=nginx.org; TORPKG=torproject; REBOOT=no; RTIME=04:30; KEYFILE=''; ECHO_OFF=0; UPDATES=yes; FULLUP=yes; SCOPE=locker; ADDRS=''; PUBADDR=''
MAXSIZE=''; RETH=''; MAXDAYS=''; UPS=''; DOWNS=''; STOREGB=''; STORED=''
YES=0; PLAN=0; MENU=''; MDKEY=''; PRICES=''; PRICEURL=''
while [ $# -gt 0 ]; do
  case "$1" in
    --domain) DOMAIN=${2:-}; shift 2 ;;
    --email) EMAIL=${2:-}; shift 2 ;;
    --support-email) SUPPORT=${2:-}; SUPPORTSET=1; shift 2 ;;
    --mailing-list-url) MLURL=${2:-}; shift 2 ;;
    --privacy-url) PRIVACY=${2:-}; PRIVACYSET=1; shift 2 ;;
    --terms-url) TERMS=${2:-}; shift 2 ;;
    --security-url) SECURL=${2:-}; shift 2 ;;
    --about-privacysafe) ABOUTPS=yes; shift ;;
    --abuse-url) ABUSE=${2:-}; ABUSESET=1; shift 2 ;;
    --webserver) WEB=${2:-}; shift 2 ;;
    --open|--test) [ "$DEPLOY" != production ] || die "$1 contradicts --production"; DEPLOY=test; shift ;;
    --production) [ "$DEPLOY" != test ] || die "--production contradicts --test/--open"; DEPLOY=production; shift ;;
    --no-auto-block) AUTOBLOCK=no; shift ;;
    --www) WWW=yes; shift ;;
    --no-www) WWW=no; shift ;;
    --no-onion) ONION=no; shift ;;
    --nginx-packages) NGINXPKG=${2:-}; shift 2 ;;
    --tor-packages) TORPKG=${2:-}; shift 2 ;;
    --no-auto-reboot) REBOOT=no; shift ;;
    --auto-reboot) REBOOT=yes; shift ;;
    --reboot-time) RTIME=${2:-}; shift 2 ;;
    --coingecko-key-file) KEYFILE=${2:-}; shift 2 ;;
    --no-auto-updates) UPDATES=no; REBOOT=no; shift ;;
    --no-full-upgrade) FULLUP=no; shift ;;
    --short-links) [ "$SHORT" != no ] || die "--short-links contradicts --no-short-links"; SHORT=yes; shift ;;
    --no-short-links) [ "$SHORT" != yes ] || die "--no-short-links contradicts --short-links"; SHORT=no; shift ;;
    --service-plans) PLANSFILE=${2:-}; shift 2 ;;
    --announce-paid-plans) ANNOUNCE=yes; shift ;;
    --no-announce-paid-plans) ANNOUNCE=no; shift ;;
    --short-domain) SHORTDOM=$(printf '%s' "${2:-}" | tr 'A-Z' 'a-z'); shift 2 ;;
    --short-www) SHORTWWW=yes; shift ;;
    --no-short-www) SHORTWWW=no; shift ;;
    --abuse-protection) PROTECT=${2:-}; shift 2 ;;
    --abuse-scope) SCOPE=${2:-}; shift 2 ;;
    --abuse-address) ADDRS="$ADDRS ${2:-}"; shift 2 ;;
    --public-address) PUBADDR=${2:-}; shift 2 ;;
    --max-size) MAXSIZE=${2:-}; shift 2 ;;
    --retention-hours) RETH=${2:-}; shift 2 ;;
    --max-retention-days) MAXDAYS=${2:-}; shift 2 ;;
    --max-active-uploads) UPS=${2:-}; shift 2 ;;
    --max-active-downloads) DOWNS=${2:-}; shift 2 ;;
    --max-store-gb) STOREGB=${2:-}; shift 2 ;;
    --max-stored-lockers) STORED=${2:-}; shift 2 ;;
    --prices) PRICES=${2:-}; shift 2 ;;
    --price-url) PRICEURL=${2:-}; shift 2 ;;
    --prices-confirmed) shift ;;   # no longer asked; kept for older scripts
    --guided) MENU=1; shift ;;
    --advanced) MENU=2; shift ;;
    --yes|-y) YES=1; shift ;;
    --plan) PLAN=1; shift ;;
    -h|--help) sed -n '5,51p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) die "Unknown option: $1 (see --help)" ;;
  esac
done
INTERACTIVE=0; [ -t 0 ] && [ -t 1 ] && [ $YES -eq 0 ] && INTERACTIVE=1
# The defaults come from install.py, the one place they are defined.
DEFAULTS=$(python3 "$HERE/install.py" --print-defaults) || die "install.py is missing or broken"
dflt() { printf '%s' "$DEFAULTS" | python3 -c 'import json,sys; d=json.load(sys.stdin)
for k in sys.argv[1:]: d=d[k]
print(d)' "$@"; }

# ---------- validation (one rule per answer; the full set is checked again by install.py) ----------
valid_domain() {
  [ ${#1} -le 253 ] || { say "  That name is longer than 253 characters."; return 1; }
  printf '%s' "$1" | grep -Eq '^([A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$' || { say "  Not a domain name (for example locker.example.org)."; return 1; }
}
valid_email() { printf '%s' "$1" | grep -Eq '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' || { say "  Not an email address."; return 1; }; }
valid_opt_email() { [ -z "$1" ] || valid_email "$1"; }
valid_https() { [ -z "$1" ] || printf '%s' "$1" | grep -Eq '^https://[^[:space:]"<>]+$' || { say "  Give an https:// address, or press Enter to skip."; return 1; }; }
valid_abuse() { [ -z "$1" ] || printf '%s' "$1" | grep -Eq '^(https://|mailto:)[^[:space:]"<>]+$' || { say "  Give an https:// or mailto: address, or press Enter to skip."; return 1; }; }
valid_ip() { python3 -c 'import ipaddress,sys; a=ipaddress.ip_address(sys.argv[1]); sys.exit(a.is_loopback or a.is_link_local or a.is_unspecified)' "$1" 2>/dev/null || { say "  Not a usable IP address."; return 1; }; }
valid_opt_ip() { [ -z "$1" ] || valid_ip "$1"; }
valid_price_url() {
  [ -z "$1" ] && return 0
  printf '%s' "$1" | grep -Eq '^(https://[A-Za-z0-9.-]+(:[0-9]{1,5})?|http://[a-z2-7]{56}\.onion(:[0-9]{1,5})?)/?$' || { say "  An https:// address or an http://....onion address, with no path."; return 1; }
  case "$1" in *.onion*) [ "$ONION" != no ] || { say "  An onion address needs Tor: turn Tor on in step 4, or use an https:// address."; return 1; } ;; esac
}
# The operator's own mailing-list page: https, a host name, no user name or password (install.py checks it again).
valid_signup() {
  [ -z "$1" ] && return 0
  printf '%s' "$1" | grep -Eq '^https://[A-Za-z0-9.-]+\.[A-Za-z][A-Za-z0-9-]*[A-Za-z0-9](:[0-9]{1,5})?(/[^[:space:]"<>`\\]*)?$' || { say "  Invalid address. Give an https:// address, or press Enter to skip."; return 1; }
}
# The short-link domain: optional, a real domain, and not the website's own name or its www alias.
valid_short() {
  [ -n "$1" ] || return 0
  valid_domain "$1" || return 1
  _l=$(printf '%s' "$1" | tr 'A-Z' 'a-z')
  case "$_l" in "$DOMAIN"|"$(alias_of "$DOMAIN")") say "  That is the website address. Give a different domain, or press Enter to skip."; return 1 ;; *.onion) say "  Give a public domain; onion visitors always get onion links."; return 1 ;; esac
}
valid_time() { printf '%s' "$1" | grep -Eq '^([01][0-9]|2[0-3]):[0-5][0-9]$' || { say "  Use HH:MM, for example 04:30."; return 1; }; }
valid_price_url_req() { [ -n "$1" ] || { say "  Enter the provider's address."; return 1; }; valid_price_url "$1"; }
num_in() { case "$1" in ''|*[!0-9]*) say "  A whole number, please."; return 1 ;; esac; [ "$1" -ge "$2" ] && [ "$1" -le "$3" ] || { say "  From $2 to $3, please."; return 1; }; }
# ask VAR "Question" validator [default]: asks again until the answer is valid.
ask() {
  _v=$1; _q=$2; _f=$3; _d=${4:-}
  while :; do
    if [ -n "$_d" ]; then printf '%s [%s]: ' "$_q" "$_d"; else printf '%s: ' "$_q"; fi
    read -r _a || die "No answer (end of input)"; [ -n "$_a" ] || _a=$_d
    if $_f "$_a"; then eval "$_v=\$_a"; return 0; fi
  done
}
yesno() { # yesno VAR "Question" y|n
  _v=$1; _q=$2; _d=$3
  while :; do
    if [ "$_d" = y ]; then printf '%s [Y/n]: ' "$_q"; else printf '%s [y/N]: ' "$_q"; fi
    read -r _a || die "No answer (end of input)"; [ -n "$_a" ] || _a=$_d
    case "$_a" in y|Y|yes|YES) eval "$_v=yes"; return ;; n|N|no|NO) eval "$_v=no"; return ;; esac
    say "  Please answer y or n."
  done
}
pick() { # pick VAR "Select" default max
  _v=$1
  while :; do
    printf '%s [%s]: ' "$2" "$3"; read -r _a || die "No answer (end of input)"; [ -n "$_a" ] || _a=$3
    case "$_a" in *[!0-9]*|'') ;; *) [ "$_a" -ge 1 ] && [ "$_a" -le "$4" ] && { eval "$_v=\$_a"; return; } ;; esac
    say "  Choose a number from 1 to $4."
  done
}
www_default() { case "$1" in www.*) echo yes ;; *.*.*) echo no ;; *) echo yes ;; esac; }
alias_of() { case "$1" in www.*) printf '%s' "${1#www.}" ;; *) printf 'www.%s' "$1" ;; esac; }

# ---------- DNS: does the name point at this server? (no outside service is asked) ----------
local_addrs() { ip -o addr show scope global 2>/dev/null | awk '{sub(/\/.*/, "", $4); print $4}'; }
dns_status() { # prints PASS|WARNING|FAIL and a note
  _r=$(getent ahosts "$1" 2>/dev/null | awk '{print $1}' | sort -u | tr '\n' ' ')
  [ -n "$_r" ] || { echo "FAIL|does not resolve yet: create an A (and AAAA) record pointing at this server"; return; }
  _mine=$(local_addrs; [ -z "$PUBADDR" ] || echo "$PUBADDR")
  _hit=''; _miss=''
  for x in $_r; do if printf '%s\n' "$_mine" | grep -qx "$x"; then _hit="$_hit $x"; else _miss="$_miss $x"; fi; done
  if [ -n "$_hit" ] && [ -z "$_miss" ]; then echo "PASS|points to this server ($(echo $_hit))"
  elif [ -n "$_hit" ]; then echo "WARNING|some records point here, others elsewhere ($(echo $_miss)): every A/AAAA record must point at this server"
  else echo "WARNING|resolves to $(echo $_r), which is not an address of this server; fine behind NAT if that is your public address (--public-address), otherwise fix the record"; fi
}

# ---------- the guided steps ----------
step_deploy() {
  T=$(dflt test size); TU=$(dflt test unit); TD=$(dflt test max_days)
  say ""; say "STEP 1 OF 9: Deployment"; say ""
  say "1. TEST"; say "   Free access. $T $TU uploads. Up to $TD days."; say ""
  say "2. PRODUCTION"; say "   Access-controlled service."; say ""
  say "Both use the same encryption and privacy protections."; say ""
  pick _d "Select" "$( [ "$DEPLOY" = production ] && echo 2 || echo 1)" 2
  [ "$_d" = 2 ] && DEPLOY=production || DEPLOY=test
  if [ "$DEPLOY" = test ]; then
    say ""; say "Mailing list"; say ""
    say "Optionally invite visitors to subscribe for updates when paid plans become available."
    say "Locker shows the invitation once per visit and never collects email addresses. Press Enter to skip."
    ask MLURL "Signup form URL (optional)" valid_signup "$MLURL"
    if [ -n "$MLURL" ]; then yesno ANNOUNCE "Announce paid plans as coming soon (Plans & FAQ and the invitation)?" "$( [ "$ANNOUNCE" = no ] && echo n || echo y)"; else ANNOUNCE=''; fi
  else MLURL=''; ANNOUNCE=''; fi
}
# Service plans: PrivacySafe's recommended plans, or the operator's own (names, allowances,
# sizes, retention, opens, concurrency, the free-service protection and global limits).
step_plans() {
  say ""; say "STEP 2 OF 9: Service plans"; say ""
  plans_show
  say ""; say "1. Use recommended defaults"; say "2. Customize service plans"; say ""
  pick _sp "Select" "$( [ -n "$PLANSFILE" ] && echo 2 || echo 1)" 2
  if [ "$_sp" = 2 ]; then
    if [ -z "$PLANSFILE" ]; then tmpdir _pd plans; PLANSFILE=$_pd/service-plans.json; fi
    python3 "$HERE/deploy/service_plans.py" edit "$PLANSFILE" --deployment "$DEPLOY" --mailing "$MLURL" || die "The plan editor stopped"
  else PLANSFILE=''; fi
}
plans_show() {
  set -- --deployment "$DEPLOY" --mailing "$MLURL"
  [ "$DEPLOY" != test ] || [ "${ANNOUNCE:-no}" != yes ] || set -- "$@" --announce
  python3 "$HERE/deploy/service_plans.py" show "${PLANSFILE:-/nonexistent}" "$@" | sed 's/^/  /'
}
step_domain() {
  say ""; say "STEP 3 OF 9: Website address"; say ""
  say "A domain you control, with A (and AAAA) records pointing at this server."; say "Example: locker.example.org"; say ""
  ask DOMAIN "Domain" valid_domain "$DOMAIN"
  ALIAS=$(alias_of "$DOMAIN")
  _w=${WWW:-$(www_default "$DOMAIN")}
  yesno WWW "Also answer at $ALIAS?" "$( [ "$_w" = yes ] && echo y || echo n)"
  _s=$(dns_status "$DOMAIN"); say "  DNS for $DOMAIN: ${_s%%|*}: ${_s#*|}"
  if [ "${_s%%|*}" = WARNING ] && [ -z "$PUBADDR" ]; then
    say "  Behind NAT? Enter this server's public address to compare (Enter to skip; used only for this check)."
    ask PUBADDR "  Public address" valid_opt_ip ""
    [ -z "$PUBADDR" ] || { _s=$(dns_status "$DOMAIN"); say "  DNS for $DOMAIN: ${_s%%|*}: ${_s#*|}"; }
  fi
  [ "$WWW" = no ] || { _s=$(dns_status "$ALIAS"); say "  DNS for $ALIAS: ${_s%%|*}: ${_s#*|}"; }
  if [ "$SHORT" != no ]; then
    say ""; say "Short link domain"; say ""
    say "Optionally use a short domain of your own for shared links, such as a two-letter .to name."
    say "Its A (and AAAA) records must point at this server. Press Enter to use $DOMAIN."
    ask SHORTDOM "Short link domain (optional)" valid_short "$SHORTDOM"
    SHORTDOM=$(printf '%s' "$SHORTDOM" | tr 'A-Z' 'a-z')
    if [ -n "$SHORTDOM" ]; then
      _sw=${SHORTWWW:-$(www_default "$SHORTDOM")}
      yesno SHORTWWW "Also answer at $(alias_of "$SHORTDOM")?" "$( [ "$_sw" = yes ] && echo y || echo n)"
      _s=$(dns_status "$SHORTDOM"); say "  DNS for $SHORTDOM: ${_s%%|*}: ${_s#*|}"
      [ "$SHORTWWW" = no ] || { _s=$(dns_status "$(alias_of "$SHORTDOM")"); say "  DNS for $(alias_of "$SHORTDOM"): ${_s%%|*}: ${_s#*|}"; }
    fi
  fi
  say ""; say "Web server"; say "1. Nginx (recommended)"; say "2. Apache"
  pick _w "Select" "$( [ "$WEB" = apache ] && echo 2 || echo 1)" 2; [ "$_w" = 2 ] && WEB=apache || WEB=nginx
}
step_https() {
  say ""; say "STEP 4 OF 9: HTTPS"; say ""
  say "A Let's Encrypt certificate is set up and renewed automatically."
  say "The certificate email is shared with the certificate authority only. It is never shown on your site."; say ""
  ask EMAIL "Certificate email (private)" valid_email "$EMAIL"
}
step_tor() {
  say ""; say "STEP 5 OF 9: Tor access"; say ""
  say "An onion service gives Tor Browser users a private way in. No extra domain is needed."; say ""
  yesno ONION "Enable Tor onion service?" "$( [ "$ONION" = no ] && echo n || echo y)"
}
step_public() {
  say ""; say "STEP 6 OF 9: Public contact information"; say ""
  say "Shown on your Locker site. All optional."; say ""
  ask SUPPORT "Support email (public, optional)" valid_opt_email "$SUPPORT"
  ask PRIVACY "Privacy policy URL (optional)" valid_https "$PRIVACY"
  ask TERMS "Terms of service URL (optional)" valid_https "$TERMS"
  ask SECURL "Security policy URL (optional)" valid_https "$SECURL"
  ask ABUSE "Abuse reporting URL (optional)" valid_abuse "$ABUSE"
  if [ -z "$ABUSE" ] && [ -n "$SUPPORT" ]; then
    yesno _u "Use the support email for abuse reports?" y
    [ "$_u" = no ] || ABUSE="mailto:$SUPPORT"
  fi
}
step_abuse() {
  say ""; say "STEP 7 OF 9: Abuse protection"; say ""
  say "Blocks only sources that actually abuse the service. Automatic blocks expire. No IP histories."; say ""
  say "1. Dedicated server (recommended)"
  say "   The kernel firewall drops blocked sources on ports 80 and 443 of this server,"
  say "   including other websites on those ports. Other ports and forwarded traffic are not covered."
  say "2. Website only"
  say "   The web server checks each request to Locker's website. Nothing else is affected."; say ""
  pick _p "Select" "$( [ "$PROTECT" = website ] && echo 2 || echo 1)" 2
  [ "$_p" = 2 ] && PROTECT=website || PROTECT=dedicated
}
step_updates() {
  say ""; say "STEP 8 OF 9: Security updates"; say ""
  yesno UPDATES "Automatic security updates?" "$( [ "$UPDATES" = no ] && echo n || echo y)"
  if [ "$UPDATES" = yes ]; then
    yesno REBOOT "Automatic reboots when needed?" "$( [ "$REBOOT" = yes ] && echo y || echo n)"
    [ "$REBOOT" = no ] || ask RTIME "  Maintenance time (HH:MM, server time)" valid_time "$RTIME"
  else REBOOT=no; fi
}
# Advanced: limits, short links, market prices, packages and the exact firewall scope.
step_advanced() {
  say ""; say "ADVANCED SETTINGS (Enter keeps the recommended value)"; say ""
  _k=$DEPLOY
  say "Upload sizes, retention and allowances are set per plan (step 2); simultaneous uploads and"; say "downloads under Customize service plans, Global service limits."; say ""
  ask STOREGB "Storage ceiling for all Lockers, GB (0 = none; the free-disk reserve always applies)" "num_in_store" "${STOREGB:-$(dflt max_store_gb)}"
  ask STORED "Most Lockers stored at once (0 = no ceiling)" "num_in_stored" "${STORED:-$(dflt max_stored_lockers)}"
  yesno SHORT "Short links (recommended)" "$( [ "$SHORT" = no ] && echo n || echo y)"
  [ "$SHORT" = yes ] || SHORTDOM=''
  step_prices
  [ "$WEB" = apache ] && say "  Apache: it has no per-visitor request limits or service-wide edge budget of its own (docs/ABUSE_PROTECTION.md, Apache)."
  if [ "$WEB" = nginx ]; then pick _n "Nginx packages: 1 from nginx.org (newest fixes, recommended), 2 from your distribution" "$( [ "$NGINXPKG" = distro ] && echo 2 || echo 1)" 2; [ "$_n" = 2 ] && NGINXPKG=distro || NGINXPKG=nginx.org; fi
  if [ "$ONION" = yes ]; then pick _t "Tor packages: 1 from the Tor Project (recommended), 2 from your distribution" "$( [ "$TORPKG" = distro ] && echo 2 || echo 1)" 2; [ "$_t" = 2 ] && TORPKG=distro || TORPKG=torproject; fi
  [ "$PROTECT" = dedicated ] && step_scope
  yesno AUTOBLOCK "Automatic, expiring blocks of abusive sources (recommended)" "$( [ "$AUTOBLOCK" = no ] && echo n || echo y)"
  yesno FULLUP "Update every installed package first (recommended)" "$( [ "$FULLUP" = no ] && echo n || echo y)"
  [ "$AUTOBLOCK" = no ] || AUTOBLOCK=yes
}
# Firewall scope (dedicated protection). Invalid input never widens it: it is asked again.
step_scope() {
  say ""; say "Firewall scope"
  say "1. All local addresses, ports 80 and 443 (recommended)"
  say "2. Selected addresses, ports 80 and 443"
  say "3. Entire host: every port of this server"
  _cur=1; [ -n "${ADDRS# }" ] && _cur=2; [ "$SCOPE" = host ] && _cur=3
  pick _s "Select" "$_cur" 3
  case "$_s" in
    1) SCOPE=locker; ADDRS='' ;;
    2) SCOPE=locker
       while :; do
         printf '  Addresses of this server, separated by spaces [%s]: ' "${ADDRS# }"; read -r _a || die "No answer (end of input)"
         [ -n "$_a" ] || _a=${ADDRS# }
         [ -n "$_a" ] || { say "  Enter at least one address."; continue; }
         _ok=1; for x in $_a; do valid_ip "$x" >/dev/null 2>&1 || { _ok=0; break; }; done
         if [ $_ok -eq 1 ]; then ADDRS=" $_a"; break; fi
         say "  Invalid address. Try again."
       done
       say "  Protection applies to the selected addresses and ports." ;;
    3) say "  Entire host: abusive sources are dropped on every port of this server, including other services."
       yesno _h "  Apply protection to the entire host?" n
       if [ "$_h" = yes ]; then SCOPE=host; ADDRS=''; else SCOPE=locker; ADDRS=''; say "  Kept: all local addresses, ports 80 and 443."; fi ;;
  esac
}
# Market prices (advanced): optional, and never needed for Crypto & Payments to work.
step_prices() {
  say ""; say "Market prices (optional)"; say ""
  say "1. CoinGecko"; say "2. Other configured provider"; say "3. Disabled"
  pick _m "Select" "$(case "$PRICES" in coingecko) echo 1 ;; default) echo 2 ;; *) echo 3 ;; esac)" 3
  case "$_m" in
    1) PRICES=coingecko
       if [ -n "$KEYFILE" ]; then say "  Using the key in $KEYFILE."
       else
         say "  CoinGecko Pro API key (hidden; saved only in /etc/privacysafe-locker/coingecko.key, root only):"
         _try=0
         while :; do
           stty -echo 2>/dev/null || true; ECHO_OFF=1; printf '  Key: '; read -r MDKEY || true; stty echo 2>/dev/null || true; ECHO_OFF=0; say ""
           [ ${#MDKEY} -ge 16 ] && break
           _try=$((_try + 1))
           if [ -z "$MDKEY" ] || [ $_try -ge 3 ]; then MDKEY=''; PRICES=none; say "  No key given. Market prices stay disabled (you can add them later by running the installer again)."; break; fi
           say "  That doesn't look like a CoinGecko key. Paste it again, or press Enter to skip."
         done
       fi ;;
    2) PRICES=default
       ask PRICEURL "  Provider address (onion or https)" valid_price_url_req "$PRICEURL" ;;
    3) PRICES=none ;;
  esac
}
num_in_size() { num_in "$1" 1 2000; }
num_in_days() { num_in "$1" 1 90; }
num_in_reth() { num_in "$1" 1 2160 && { [ "$1" -le $(( ${MAXDAYS:-90} * 24 )) ] || { say "  It must not exceed the longest expiry (${MAXDAYS:-90} days)."; return 1; }; }; }
num_in_ups() { num_in "$1" 1 64; }
num_in_downs() { num_in "$1" 1 512; }
num_in_store() { num_in "$1" 0 1048576; }
num_in_stored() { num_in "$1" 0 100000000; }

# ---------- the configuration (install.py generates and validates everything) ----------
genargs() {
  set -- --non-interactive --mode native --webserver "$WEB" --domain "$DOMAIN" --www "$WWW" --deployment "$DEPLOY" --auto-block "$AUTOBLOCK" \
    --abuse-backend "$( [ "$PROTECT" = website ] && echo http || echo nftables)" --abuse-scope "$SCOPE"
  [ "$ONION" = no ] || set -- "$@" --tor
  [ -z "$SUPPORT" ] || set -- "$@" --support-email "$SUPPORT"
  [ -z "$PRIVACY" ] || set -- "$@" --privacy-url "$PRIVACY"
  [ -z "$TERMS" ] || set -- "$@" --terms-url "$TERMS"
  [ -z "$SECURL" ] || set -- "$@" --security-url "$SECURL"
  [ "$ABOUTPS" != yes ] || set -- "$@" --about-privacysafe yes
  [ -z "$ABUSE" ] || set -- "$@" --abuse-url "$ABUSE"
  [ -z "$MLURL" ] || [ "$DEPLOY" != test ] || set -- "$@" --mailing-list-url "$MLURL"
  [ -z "$PLANSFILE" ] || set -- "$@" --service-plans "$PLANSFILE"
  [ "$DEPLOY" != test ] || set -- "$@" --paid-plans-announcement "${ANNOUNCE:-no}"
  [ "$SHORT" != no ] || set -- "$@" --disable-short-links
  [ -z "$SHORTDOM" ] || [ "$SHORT" = no ] || set -- "$@" --short-domain "$SHORTDOM" --short-www "${SHORTWWW:-$(www_default "$SHORTDOM")}"
  [ -z "$MAXSIZE" ] || set -- "$@" --max-size "$MAXSIZE"
  [ -z "$MAXDAYS" ] || set -- "$@" --max-retention-days "$MAXDAYS"
  [ -z "$RETH" ] || set -- "$@" --retention-hours "$RETH"
  [ -z "$UPS" ] || set -- "$@" --max-active-uploads "$UPS" --max-account-uploads "$( [ "$UPS" -lt 2 ] && echo "$UPS" || echo 2)"
  [ -z "$DOWNS" ] || set -- "$@" --max-active-downloads "$DOWNS"
  [ -z "$STOREGB" ] || set -- "$@" --max-store-gb "$STOREGB"
  [ -z "$STORED" ] || set -- "$@" --max-stored-lockers "$STORED"
  [ "$PROTECT" = website ] || for x in $ADDRS; do set -- "$@" --abuse-address "$x"; done
  for x in "$@"; do printf '%s\n' "$x"; done
}
generate() { # generate DIR: the configuration, validated by install.py; prints its error, if any
  _out=$1; _args=$(genargs)
  _old=$IFS; IFS='
'; set -- $_args; IFS=$_old
  python3 "$HERE/install.py" "$@" --output "$_out" >/dev/null 2>"$_out.err"
}
bootargs() { printf '%s' "--nginx-packages $NGINXPKG --tor-packages $TORPKG$( [ "$REBOOT" = yes ] && echo " --auto-reboot --reboot-time $RTIME")$( [ "$UPDATES" = yes ] || echo ' --no-auto-updates')$( [ "$FULLUP" = yes ] || echo ' --no-full-upgrade')$( [ "$ONION" = yes ] && echo ' --enable-tor')"; }

# ---------- preflight ----------
FAILS=0; WARNS=0
row() { printf '  %-8s %s%s\n' "$1" "$2" "${3:+: $3}"; case "$1" in FAIL) FAILS=$((FAILS + 1)) ;; WARNING) WARNS=$((WARNS + 1)) ;; esac; }
reach() { # reach HOST: can this server open an HTTPS connection to it (packages, certificates, runtime)?
  if command -v curl >/dev/null 2>&1; then curl -sS -m 10 -o /dev/null -I "https://$1/" 2>/dev/null
  else python3 -c 'import socket,ssl,sys; c=ssl.create_default_context(); s=c.wrap_socket(socket.create_connection((sys.argv[1],443),10),server_hostname=sys.argv[1]); s.close()' "$1" 2>/dev/null; fi
}
preflight() {
  FAILS=0; WARNS=0
  say ""; say "Checking this server (nothing is changed):"
  if python3 -c "import sys; sys.path.insert(0, '$HERE/deploy'); import platform_support as p; p.validate(p.os_release())" 2>/dev/null; then row PASS "supported system ($(. /etc/os-release && echo "$PRETTY_NAME"))"
  else row FAIL "supported system" "Ubuntu 24.04/26.04, Debian 13/unstable/testing or Trisquel 12 (deploy/FRESH_OS_INSTALL.md)"; fi
  case "$(uname -m)" in x86_64|aarch64) row PASS "architecture $(uname -m)" ;; *) row FAIL "architecture $(uname -m)" "the official Node.js runtime needs x86_64 or aarch64" ;; esac
  _miss=''; for x in systemctl getent awk sed grep df ip ss; do command -v "$x" >/dev/null 2>&1 || _miss="$_miss $x"; done
  [ -z "$_miss" ] && row PASS "required programs" || row FAIL "required programs" "missing:$_miss"
  _later=''; for x in curl openssl; do command -v "$x" >/dev/null 2>&1 || _later="$_later $x"; done
  [ -z "$_later" ] || row WARNING "programs installed by the setup" "$_later (installed first)"
  if [ "$(id -u)" -eq 0 ]; then row PASS "running as root"; elif [ $PLAN -eq 1 ]; then row WARNING "not root" "fine for a preview; installing needs sudo"; else row FAIL "running as root" "run with sudo"; fi
  [ -d /run/systemd/system ] && row PASS "systemd is running" || row FAIL "systemd is running" "Locker runs as systemd services"
  _mem=$(awk '/^MemTotal:/ {print int($2/1024)}' /proc/meminfo 2>/dev/null || echo 0)
  if [ "$_mem" -ge 1000 ]; then row PASS "memory ${_mem} MB"; elif [ "$_mem" -ge 480 ]; then row WARNING "memory ${_mem} MB" "1 GB or more recommended"; else row FAIL "memory ${_mem} MB" "at least 512 MB is needed"; fi
  _disk=$(df -Pk / | awk 'NR==2 {print int($4/1048576)}')
  if [ "$_disk" -ge 4 ]; then row PASS "free disk ${_disk} GB"; elif [ "$_disk" -ge 2 ]; then row WARNING "free disk ${_disk} GB" "4 GB or more recommended (Lockers are stored here too)"; else row FAIL "free disk ${_disk} GB" "at least 2 GB is needed"; fi
  _ino=$(df -Pi /var 2>/dev/null | awk 'NR==2 {print $4}'); case "$_ino" in ''|-|*[!0-9]*) row PASS "free inodes" "not limited on this filesystem" ;; *) if [ "$_ino" -ge 100000 ]; then row PASS "free inodes ($_ino)"; else row WARNING "free inodes ($_ino)" "few left: many small Lockers could run out"; fi ;; esac
  for port in 80 443; do
    if ss -ltnH 2>/dev/null | awk '{print $4}' | grep -Eq "(^|:)$port\$"; then row FAIL "port $port is free" "something already listens there; this installer is for a fresh server"; else row PASS "port $port is free"; fi
  done
  if [ -e /etc/systemd/system/privacysafe-locker.service ] || [ -e /etc/systemd/system/privacysafe-locker-issuer.service ] || [ -e /opt/privacysafe-locker ]; then row FAIL "no earlier Locker installation" "to update one, use deploy/upgrade-native.sh"; else row PASS "no earlier Locker installation"; fi
  _sites=$(ls /etc/nginx/sites-enabled /etc/nginx/conf.d /etc/apache2/sites-enabled 2>/dev/null | grep -Ev '^(/|$)|^(default|000-default\.conf|default\.conf)$' | head -3 | tr '\n' ' ')
  [ -z "$_sites" ] && row PASS "no other website configuration" || row WARNING "existing web server configuration" "$_sites(other sites may conflict)"
  if command -v ufw >/dev/null 2>&1 && ufw status 2>/dev/null | grep -q '^Status: active'; then
    ufw status 2>/dev/null | grep -Eq '^(80|443)(/tcp)? .*ALLOW|Nginx|Apache' && row PASS "firewall (ufw) allows web traffic" || row WARNING "firewall (ufw) is active" "allow ports 80 and 443 (sudo ufw allow 80,443/tcp)"
  elif command -v firewall-cmd >/dev/null 2>&1 && firewall-cmd --state >/dev/null 2>&1; then row WARNING "firewalld is active" "allow http and https"
  elif command -v nft >/dev/null 2>&1 && nft list ruleset 2>/dev/null | grep -Eq 'hook input .*policy drop'; then row WARNING "an nftables input policy drops by default" "make sure ports 80 and 443 are accepted"
  else row PASS "no host firewall in the way" "(your provider's firewall must allow 80 and 443)"; fi
  _s=$(dns_status "$DOMAIN"); row "${_s%%|*}" "DNS for $DOMAIN" "${_s#*|}"
  [ "$WWW" = no ] || { _s=$(dns_status "$ALIAS"); _st=${_s%%|*}; [ "$_st" = FAIL ] && _st=WARNING; row "$_st" "DNS for $ALIAS" "${_s#*|}$( [ "${_s%%|*}" = FAIL ] && echo ' (the certificate then covers the main name only)')"; }
  if [ -n "$SHORTDOM" ] && [ "$SHORT" != no ]; then
    _s=$(dns_status "$SHORTDOM"); row "${_s%%|*}" "DNS for $SHORTDOM (short links)" "${_s#*|}"
    [ "$SHORTWWW" = no ] || { _s=$(dns_status "$(alias_of "$SHORTDOM")"); row "${_s%%|*}" "DNS for $(alias_of "$SHORTDOM") (short links)" "${_s#*|}$( [ "${_s%%|*}" = FAIL ] && echo ' (choose not to answer at this name, or add the record)')"; }
  fi
  for h in acme-v02.api.letsencrypt.org nodejs.org $( [ "$WEB" = nginx ] && [ "$NGINXPKG" = nginx.org ] && echo nginx.org) $( [ "$ONION" = yes ] && [ "$TORPKG" = torproject ] && echo deb.torproject.org); do
    # Test-only (the fresh-system harness, whose network allows only the package mirrors and
    # pre-places the certificate and the runtime): LOCKER_TEST_HARNESS=1 reports these as warnings.
    if reach "$h"; then row PASS "outbound HTTPS to $h"; elif [ "${LOCKER_TEST_HARNESS:-}" = 1 ]; then row WARNING "outbound HTTPS to $h" "unreachable (test harness)"; else row FAIL "outbound HTTPS to $h" "needed during installation"; fi
  done
  if [ "$PROTECT" = dedicated ]; then
    if [ "$(systemd-detect-virt --container 2>/dev/null || echo none)" != none ]; then row WARNING "dedicated protection in a container" "the kernel firewall may not be available; consider website-only protection"
    elif [ -d /sys/module/nf_tables ] || modprobe -n -q nf_tables 2>/dev/null; then row PASS "kernel firewall (nftables) available"
    else row WARNING "kernel firewall (nftables)" "the nf_tables module was not found; website-only protection works everywhere"; fi
  else row PASS "website-only protection" "works with any firewall"; fi
  row LATER "web server modules (TLS, proxy, request checks)" "installed with the packages; checked by the web server's own test before it starts"
  row LATER "certificate" "Let's Encrypt connects to port 80 of $DOMAIN during installation"
  say ""
  if [ "$FAILS" -gt 0 ]; then say "  $FAILS check(s) FAILED: they must be fixed before installing."; elif [ "$WARNS" -gt 0 ]; then say "  No failures; $WARNS warning(s) above."; else say "  All checks passed."; fi
}

# ---------- review ----------
review() {
  say ""; say "STEP 9 OF 9: Review and install"; say ""
  say "Deployment: $(echo $DEPLOY | tr a-z A-Z)$( [ "$DEPLOY" = test ] && echo ' (free access)' || echo ' (access-controlled)')"
  say "Website: https://$DOMAIN$( [ "$WWW" = yes ] && echo " (and $ALIAS, redirecting)")"
  say "Web server: $( [ "$WEB" = apache ] && echo Apache || echo Nginx)"
  say "HTTPS: TLS 1.3, Let's Encrypt (certificate email $EMAIL, not shown on the site)"
  say "Tor onion service: $( [ "$ONION" = yes ] && echo Enabled || echo Disabled)"; say ""
  say "Short links: $( [ "$SHORT" = no ] && echo Disabled || echo Enabled)"
  [ "$SHORT" = no ] || say "Short link domain: $( [ -n "$SHORTDOM" ] && echo "https://$SHORTDOM$( [ "$SHORTWWW" = yes ] && echo " (and $(alias_of "$SHORTDOM"))")" || echo "$DOMAIN (the website address)")"
  say ""; plans_show; say ""
  say "Crypto & Payments: Enabled"
  say "Market prices: $(case "$PRICES" in coingecko) echo CoinGecko ;; default) echo 'Other configured provider' ;; *) echo 'Disabled (optional)' ;; esac)"
  say "Nearby (BETA): Enabled"
  say "Public support email: ${SUPPORT:-none}   Privacy policy: ${PRIVACY:-none}   Abuse reports: ${ABUSE:-none}"
  say "Terms of service: ${TERMS:-none}   Security policy: ${SECURL:-none}"
  say "About page: /about/ (product, videos, plans and FAQ$( [ "$ABOUTPS" = yes ] && echo ', with PrivacySafe team, ecosystem and newsletter'))"
  if [ "$DEPLOY" = test ]; then
    if [ -n "$MLURL" ]; then say "Mailing list invitation: Enabled"; say "Subscription page: $MLURL"; else say "Mailing list invitation: Disabled"; fi
  fi
  say ""
  if [ "$PROTECT" = website ]; then _sc='website only'
  elif [ "$SCOPE" = host ]; then _sc='entire host (every port)'
  elif [ -n "${ADDRS# }" ]; then _sc="selected addresses (${ADDRS# }), ports 80 and 443"
  else _sc='all local addresses, ports 80 and 443'; fi
  say "Abuse protection: $_sc"
  say "Automatic blocks: $( [ "$AUTOBLOCK" = no ] && echo Disabled || echo 'Expiring, observed abuse only')"
  say "Administrator blocks: Available"
  say "Visitor IP histories: None"; say ""
  say "Security updates: $( [ "$UPDATES" = yes ] && echo 'Automatic (daily)' || echo 'Disabled: install them yourself')"
  say "Automatic reboots: $( [ "$REBOOT" = yes ] && echo "At $RTIME, only when an update needs it" || echo Disabled)"; say ""
  say "What installing changes on this server:"
  [ "$FULLUP" = yes ] && say "  - every installed package is updated first (apt-get full-upgrade)"
  say "  - packages: $( [ "$WEB" = nginx ] && { [ "$NGINXPKG" = nginx.org ] && echo 'Nginx from nginx.org' || echo 'Nginx'; } || echo 'Apache')$( [ "$ONION" = yes ] && echo ', tor')$( [ "$PROTECT" = dedicated ] && echo ', nftables'), certbot, unattended-upgrades and tools"
  say "  - the official Node.js $(cat "$HERE/deploy/node-version") runtime (signature-checked) and a daily runtime update job"
  say "  - Locker in /opt/privacysafe-locker, its data in /var/lib/privacysafe-locker; service users and systemd services"
  say "  - abuse protection services$( [ "$PROTECT" = dedicated ] && echo ' and a firewall table of their own (inet privacysafe_locker; your other rules are untouched)')"
  say "  - the web server configuration for $DOMAIN, a certificate and its renewal$( [ "$ONION" = yes ] && echo ', the Tor onion service')"
  say "  - the privacysafe-locker-admin command"; say ""
  say "No changes have been made to your server."
}
change() {
  say ""; say "Change which step? 1 Deployment, 2 Service plans, 3 Website address and web server, 4 HTTPS,"
  say "5 Tor, 6 Public contact information, 7 Abuse protection, 8 Security updates, 9 Advanced settings"
  pick _c "Step" 1 9
  case "$_c" in 1) step_deploy ;; 2) step_plans ;; 3) step_domain ;; 4) step_https ;; 5) step_tor ;; 6) step_public ;; 7) step_abuse ;; 8) step_updates ;; 9) step_advanced ;; esac
}
show_plan() {
  tmpdir _g plan
  if generate "$_g"; then python3 "$HERE/deploy/bootstrap-host.py" --generated "$_g" --cert-email "$EMAIL" $(bootargs)
  else say "The configuration is not valid: $(tail -1 "$_g.err")"; fi
  rm -rf "$_g" "$_g.err"
  say ""; say "That was the plan only: a temporary configuration was generated and deleted; nothing on this server was changed."
}

# ---------- 1. questions ----------
if [ $INTERACTIVE -eq 1 ]; then
  if [ -z "$MENU" ] && [ $PLAN -eq 0 ]; then
    say ""; say "PrivacySafe Locker"; say "Share without worry."; say ""
    say "1. Guided installation (recommended)"; say "2. Advanced installation"; say "3. Preview installation without making changes"; say "4. Exit"; say ""
    pick MENU "Select" 1 4
    [ "$MENU" != 4 ] || { say "Nothing was changed."; exit 0; }
    [ "$MENU" != 3 ] || { PLAN=1; MENU=1; }
  fi
  [ -n "$MENU" ] || MENU=1
  step_deploy; step_plans; step_domain; step_https; step_tor; step_public; step_abuse; step_updates
  [ "$MENU" != 2 ] || step_advanced
else
  [ -n "$DOMAIN" ] || die "Missing --domain (no terminal to ask on)"
  [ -n "$EMAIL" ] || die "Missing --email (no terminal to ask on)"
  valid_domain "$DOMAIN" >/dev/null || die "Not a domain name: $DOMAIN"
  valid_email "$EMAIL" >/dev/null || die "Not an email address: $EMAIL"
  valid_opt_email "$SUPPORT" >/dev/null || die "Not an email address: $SUPPORT"
  valid_https "$PRIVACY" >/dev/null || die "--privacy-url must be an https: address"
  valid_https "$TERMS" >/dev/null || die "--terms-url must be an https: address"
  valid_https "$SECURL" >/dev/null || die "--security-url must be an https: address"
  valid_abuse "$ABUSE" >/dev/null || die "--abuse-url must be an https: or mailto: address"
  valid_signup "$MLURL" >/dev/null || die "--mailing-list-url must be an https:// address with a host name"
  [ -z "$PUBADDR" ] || valid_ip "$PUBADDR" >/dev/null || die "--public-address must be an IP address"
  [ "$PRICES" != coingecko ] || [ -n "$KEYFILE" ] || die "--prices coingecko without a terminal needs --coingecko-key-file FILE (a root-only file holding the key)"
  [ -n "$DEPLOY" ] || DEPLOY=test
  [ -z "$MLURL" ] || [ "$DEPLOY" = test ] || die "--mailing-list-url applies to TEST (free access) only; PRODUCTION keeps the access screen"
  [ -z "$PLANSFILE" ] || [ -f "$PLANSFILE" ] || die "--service-plans: no such file: $PLANSFILE"
  [ -n "$ANNOUNCE" ] || { [ -n "$MLURL" ] && ANNOUNCE=yes || ANNOUNCE=no; }
  ALIAS=$(alias_of "$DOMAIN"); [ -n "$WWW" ] || WWW=$(www_default "$DOMAIN")
  valid_short "$SHORTDOM" >/dev/null || die "--short-domain must be a domain of your own, different from --domain"
fi
[ -z "$SHORTDOM" ] || [ "$SHORT" != no ] || die "--short-domain contradicts --no-short-links"
[ -z "$SHORTDOM" ] || [ -n "$SHORTWWW" ] || SHORTWWW=$(www_default "$SHORTDOM")
[ -n "$ONION" ] || ONION=yes; [ -n "$SHORT" ] || SHORT=yes; [ -n "$PROTECT" ] || PROTECT=dedicated; [ -n "$AUTOBLOCK" ] || AUTOBLOCK=yes
case "$WEB" in nginx|apache) ;; *) die "--webserver must be nginx or apache" ;; esac
case "$NGINXPKG" in nginx.org|distro) ;; *) die "--nginx-packages must be nginx.org or distro" ;; esac
case "$TORPKG" in torproject|distro) ;; *) die "--tor-packages must be torproject or distro" ;; esac
case "$PROTECT" in dedicated|website) ;; *) die "--abuse-protection must be dedicated or website" ;; esac
case "$SCOPE" in locker|host) ;; *) die "--abuse-scope must be locker or host" ;; esac
# An address that isn't one of this server's own usable addresses stops here: it never widens the scope.
for x in $ADDRS; do valid_ip "$x" >/dev/null 2>&1 || die "--abuse-address $x: Invalid address."; done
[ "$SCOPE" != host ] || [ -z "${ADDRS# }" ] || die "--abuse-scope host covers every address; leave out --abuse-address"
valid_time "$RTIME" >/dev/null || die "--reboot-time must be HH:MM"
[ -n "$PRICES" ] || PRICES=none
case "$PRICES" in default|coingecko|none) ;; *) die "--prices must be coingecko, default or none" ;; esac
[ "$PRICES" = default ] || [ -z "$PRICEURL" ] || die "--price-url goes with --prices default"
[ "$PRICES" != default ] || [ -n "$PRICEURL" ] || die "--prices default needs --price-url (the provider's onion or https address)"
valid_price_url "$PRICEURL" >/dev/null || die "--price-url must be https://host or http://<address>.onion (an onion address needs Tor)"
if [ -n "$KEYFILE" ]; then
  [ -f "$KEYFILE" ] && [ ! -L "$KEYFILE" ] || die "--coingecko-key-file: not a regular file"
  [ "$(stat -c '%u %a' "$KEYFILE" 2>/dev/null)" = "0 400" ] || [ "$(stat -c '%u %a' "$KEYFILE" 2>/dev/null)" = "0 600" ] || die "--coingecko-key-file must belong to root with mode 0400 or 0600"
fi
[ "$UPDATES" = yes ] || REBOOT=no

# ---------- 2. preflight and review (fix and review again without starting over) ----------
while :; do
  tmpdir CHECK check
  if ! generate "$CHECK"; then
    _e=$(grep -v '^Detected' "$CHECK.err" | tail -1); rm -rf "$CHECK" "$CHECK.err"
    [ $INTERACTIVE -eq 1 ] || die "Invalid settings: $_e"
    say ""; say "These settings are not valid: $_e"; change; continue
  fi
  rm -rf "$CHECK" "$CHECK.err"
  preflight
  review
  if [ $INTERACTIVE -eq 0 ]; then
    [ "$FAILS" -eq 0 ] || [ $PLAN -eq 1 ] || die "$FAILS check(s) failed; nothing was changed"
    [ $PLAN -eq 0 ] || { show_plan; exit 0; }
    [ $YES -eq 1 ] || die "Add --yes to install without a prompt"
    break
  fi
  say ""
  if [ $PLAN -eq 1 ]; then say "1. Display detailed installation plan"; say "2. Change settings"; say "3. Exit"; pick _r "Select" 1 3
    case "$_r" in 1) show_plan; exit 0 ;; 2) change; continue ;; 3) say "Nothing was changed."; exit 0 ;; esac
  fi
  say "1. Install"; say "2. Change settings"; say "3. Display detailed installation plan"; say "4. Exit"; say ""
  pick _r "Select" "$( [ "$FAILS" -eq 0 ] && echo 1 || echo 2)" 4
  case "$_r" in
    1) [ "$FAILS" -eq 0 ] && break; say "  $FAILS check(s) failed above; fix them first (nothing was changed)." ;;
    2) change ;;
    3) show_plan ;;
    4) say "Nothing was changed."; exit 0 ;;
  esac
done

# ---------- 3. install ----------
tmpdir GEN setup
generate "$GEN" || die "Could not generate the configuration: $(tail -1 "$GEN.err")"
rm -f "$GEN.err"
python3 "$HERE/deploy/bootstrap-host.py" --generated "$GEN" --cert-email "$EMAIL" $(bootargs) --apply || { TMPS=$(printf '%s' "$TMPS" | sed "s#$GEN##"); die "Installation stopped (see above). The generated configuration is in $GEN"; }
MDENV=/etc/privacysafe-locker/market-data.env
# Market prices: configuring a provider turns publishing on. The provider's terms (display,
# attribution, caching) are the administrator's to check: tools/market-data/README.md.
if [ "$PRICES" = coingecko ]; then
  if [ -n "$KEYFILE" ]; then install -m 0400 -o root -g root "$KEYFILE" /etc/privacysafe-locker/coingecko.key
  elif [ -n "$MDKEY" ]; then
    # From this shell's memory straight into a root-only file (printf is a shell builtin: the key is never a program argument).
    ( umask 077; printf '%s\n' "$MDKEY" > /etc/privacysafe-locker/coingecko.key ); chmod 0400 /etc/privacysafe-locker/coingecko.key
  fi
  MDKEY=set
  sed -i -e 's/^MD_SOURCE=.*/MD_SOURCE=coingecko/' -e 's/^MD_TRANSPORT=.*/MD_TRANSPORT=subscription/' "$MDENV"
elif [ "$PRICES" = default ]; then
  sed -i -e 's/^MD_SOURCE=.*/MD_SOURCE=pricedb/' -e 's/^MD_TRANSPORT=.*/MD_TRANSPORT=live/' -e '/^#\{0,1\}MD_PRICEDB_URL=/d' -e '/^#\{0,1\}MD_TOR_SOCKS=/d' "$MDENV"
  printf 'MD_PRICEDB_URL=%s\n' "${PRICEURL%/}" >> "$MDENV"
  case "$PRICEURL" in *.onion*) printf 'MD_TOR_SOCKS=127.0.0.1:9050\n' >> "$MDENV" ;; esac
fi
if [ "$PRICES" != none ]; then
  sed -i -e 's/^MD_PUBLISH_CONFIRMED=.*/MD_PUBLISH_CONFIRMED=yes/' "$MDENV"
  systemctl enable --now privacysafe-locker-market-data.service >/dev/null 2>&1 || say "Market prices: the service did not start; see tools/market-data/README.md"
fi

# ---------- 4. verify that it really works, then say so ----------
say ""; say "Checking the installation (a minute or two):"
tmpdir VER verify
VERIFY_STATUS=0
python3 "$HERE/deploy/verify-install.py" --domain "$DOMAIN" --deployment "$DEPLOY" --summary "$VER/summary.tsv" $( [ "$ONION" = yes ] && echo --onion) $( [ "$SHORT" = no ] && echo --no-short-links) $( [ -n "$SHORTDOM" ] && [ "$SHORT" != no ] && echo --short-domain "$SHORTDOM") $( [ "$SHORTWWW" = yes ] && [ -n "$SHORTDOM" ] && echo --short-www) || VERIFY_STATUS=$?
S() { awk -F'\t' -v k="$1" '$1 == k {print $2}' "$VER/summary.tsv" 2>/dev/null; }
ONION_HOST=$(S onion_host)
say ""
if [ "$VERIFY_STATUS" -eq 0 ]; then
  say "Installation complete."; say ""; say "All required checks passed."; say "Your Locker service is ready."; say ""
else
  say "Installation requires attention."; say ""; say "Some required checks failed."; say "Review the results below."; say ""
  _failed=$(S failed)
  [ -z "$_failed" ] || { say "Failed:"; printf '%s\n' "$_failed" | tr ';' '\n' | sed 's/^/  - /'; say ""; }
fi
say "Website: https://$DOMAIN"
[ -z "$ONION_HOST" ] || say "Tor onion service: http://$ONION_HOST"
say "Deployment: $(echo $DEPLOY | tr a-z A-Z)"
_sz=$(S size); _mr=$(S max_retention)
[ -n "$_sz" ] || _sz="${MAXSIZE:-$(dflt $DEPLOY size)} $(dflt $DEPLOY unit)"
[ -n "$_mr" ] || _mr="${MAXDAYS:-$(dflt $DEPLOY max_days)} days"
if [ "$DEPLOY" = test ]; then say "Free access. Up to $_sz for $_mr."
else say "Access-controlled. Create the first invitation with: sudo privacysafe-locker-admin invite"; fi
say ""
for k in HTTPS 'Locker service' 'Short links' 'Abuse protection' 'Firewall scope' 'Privacy configuration' 'Tor configuration' 'Crypto & Payments' 'Market prices'; do
  v=$(S "$k"); [ -n "$v" ] && printf '%s: %s\n' "$k" "$v"
done
say ""; say "Administrator commands:"
say "  sudo privacysafe-locker-admin doctor"; say "  sudo privacysafe-locker-admin privacy-audit"
say "  sudo privacysafe-locker-admin abuse-doctor"; say "  sudo privacysafe-locker-admin abuse-status"
say "  sudo python3 /opt/privacysafe-locker/deploy/verify-install.py --domain $DOMAIN   (these checks again)"
say ""
[ "$DEPLOY" != test ] || { [ -n "$MLURL" ] && say "Mailing list invitation: Enabled ($MLURL)" || say "Mailing list invitation: Disabled"; say ""; }
say "Optional: exempt your network from automatic blocks with"
say "  sudo privacysafe-locker-admin trust-network"
say "(asked at a hidden prompt). Upstream firewalls and service-wide limits still apply to it."
[ -z "$ONION_HOST" ] || { say ""; say "Back up the onion identity (/var/lib/tor/privacysafe_locker, root only) to keep the same onion"; say "address after reinstalling. Never back it up together with Locker data."; }
say ""
[ "$VERIFY_STATUS" -eq 0 ] || exit 1
say "Share without worry."
