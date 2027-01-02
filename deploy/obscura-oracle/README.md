# Obscura on Oracle Cloud Always Free ARM

This bundle gives VyapaarSetu's agents their own Obscura browser without
exposing raw CDP. Caddy is the only public service (80/443, automatic
Let's Encrypt TLS). Obscura listens only on the Docker Compose network and
requires `Authorization: Bearer <token>`; VyapaarSetu sends that header and
never puts the token in the URL.

## 1. Create the Oracle instance (account owner step)

Oracle signup and identity/payment verification must be done by Kartikey;
never share card details or one-time codes with an agent.

In the OCI Console, in the tenancy home region:

1. Compute → Instances → Create instance.
2. Image: Canonical Ubuntu 24.04.
3. Shape: Ampere → `VM.Standard.A1.Flex`, **2 OCPU / 12 GB** (the current
   Always Free A1 allowance; do not create the old 4 OCPU / 24 GB size).
4. Networking: public subnet, assign a public IPv4 address. Reserve that
   public IP if OCI offers it, so the sslip.io hostname stays stable.
5. Add Kartikey's SSH public key. Never upload a private key.
6. Create. If A1 capacity is unavailable, retry later or in another
   availability domain in the home region; do not silently switch to a
   paid shape.

Open ingress in the subnet Security List or an NSG:

| Source | Protocol | Destination port | Why |
|---|---|---:|---|
| Kartikey's IP /32 if possible | TCP | 22 | SSH |
| 0.0.0.0/0 | TCP | 80 | Let's Encrypt + redirect |
| 0.0.0.0/0 | TCP | 443 | WSS CDP through Caddy |
| 0.0.0.0/0 | UDP | 443 | HTTP/3, optional |

Do **not** open 9222. The installer opens host iptables 80/443; OCI also
needs the Security List/NSG rules above. Do not use UFW on OCI Ubuntu.

## 2. Install on the instance

Copy this directory to the instance, then:

```bash
ssh ubuntu@<public-ip>
cd obscura-oracle
bash install.sh
```

With a real domain whose A record already points at the instance:

```bash
DOMAIN=browser.example.com bash install.sh
```

Without `DOMAIN`, the installer uses `<dashed-public-ip>.sslip.io`, which
resolves back to the instance and lets Caddy obtain a normal certificate
with no domain purchase. A real domain is preferable long term.

The installer:

- installs Docker Engine + Compose from Docker's Ubuntu ARM64 repository;
- opens and persists host iptables TCP 80/443;
- generates a 64-hex-character token into `/opt/vyapaarsetu-obscura/.env`
  with mode 600, preserving it on reruns;
- builds pinned Obscura v0.3.0 from the official ARM64 release archive and
  verifies it against the release `SHA256SUMS`;
- starts Obscura (non-root, read-only rootfs, dropped capabilities, no host
  port) behind Caddy TLS;
- verifies unauthenticated CDP discovery is rejected and authenticated
  discovery answers.

## 3. Wire Vercel (only after verify passes)

In the existing Vercel `vyapaarsetu` project, production environment:

```text
OBSCURA_CDP_URL=wss://<domain>/devtools/browser
OBSCURA_CDP_TOKEN=<same token from /opt/vyapaarsetu-obscura/.env>
```

Redeploy, confirm `/api/health` reports the browser configured, then run
one owner-approved read-only research job from the workspace against a
public HTTPS page. A job is verified only when its saved evidence contains
the final URL, title, extracted text/links and screenshot (or an explicit
screenshot failure), with no login, form submission, message or spend.

## Operations

```bash
cd /opt/vyapaarsetu-obscura
sudo bash verify.sh
sudo docker compose ps
sudo docker compose logs --tail=100 caddy obscura
sudo docker compose restart
```

Rotate the token by replacing `OBSCURA_CDP_TOKEN` in `.env`, running
`sudo docker compose up -d`, updating Vercel, and redeploying VyapaarSetu.
Treat the token as full browser control. Back up `.env` in a password
manager, never in Git or chat. Oracle may reclaim idle Always Free
instances; real approved jobs are the legitimate activity signal, and the
stack can be recreated from this bundle plus the saved token/domain.
