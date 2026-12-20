# Import this package into `animadia/animadia`

The connected GitHub integration can read `animadia/animadia`, but its write operation is currently rejected with HTTP 403. This package is prepared locally and has not been pushed to GitHub.

## Windows PowerShell

1. Install Git for Windows if it is not already installed.
2. Download `Animadia_GitHub_Import.zip` and extract it directly into your Downloads folder. The ZIP creates a folder named `animadia`.
3. Clone the repository:

   ```powershell
   cd $HOME\Documents
   git clone https://github.com/animadia/animadia.git
   ```

4. Copy the extracted package contents into the cloned repository. Replace `<you>` with the actual Windows profile folder if using the example path:

   ```powershell
   $repo = "$HOME\Documents\animadia"
   $import = "$HOME\Downloads\animadia"
   Get-ChildItem -LiteralPath $import -Force | Copy-Item -Destination $repo -Recurse -Force
   ```

5. Review the change list and commit:

   ```powershell
   Set-Location $repo
   git status
   git add .
   git commit -m "chore: import Animadia v1 source baseline"
   git push origin main
   ```

## Before deployment

- Do not run database migrations against production simply because they are included in this repository.
- Inspect current Cloudflare D1 schema and take a backup first.
- Review `docs/MIGRATION_PLAN.md` and `docs/LEGACY_IDENTIFIER_MAP.md`.
- Review `docs/ARCHIVE_RECONCILIATION.md`: the workbook contains 587 final records, while the existing static website contains 548. Forty workbook titles are absent from the embedded website JSON. Do not mass-import or overwrite either source before reconciliation.
