# Set up the AnimaSipar repository

This repository is managed through its GitHub source control integration. Use the repository's own **Code** menu to copy its current clone URL; do not hard-code a repository address into setup instructions.

## Windows setup

1. Install Git for Windows if it is not already installed.
2. Open PowerShell.
3. Clone the repository using the URL copied from GitHub:

   ```powershell
   cd $HOME\Documents
   git clone <repository-clone-url> animasipar
   cd animasipar
   ```

4. Install the supported Node.js and Python versions listed in `CONTRIBUTING.md`.
5. Run the local source checks:

   ```powershell
   node --check api/animasipar-api-worker-system-v1.js
   python scripts/audit_source.py
   ```

## Change workflow

- Create a focused feature branch.
- Preserve the existing website UI and approved revisions.
- Never commit API tokens, passwords, or production secrets.
- Test database migrations against a copy before production use.
- Open a pull request and verify the automated checks before merging.
- Confirm the resulting Cloudflare build and live behavior separately; a successful source check is not proof of deployment.
