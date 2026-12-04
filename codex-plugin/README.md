# SAP MCP Servers for Codex on Windows x64

Install **SAP MCP Servers** from the **rts-ai-tools** marketplace, then open a new local Codex chat. The plugin bundles API Hub, Road Map Explorer, SAP Notes, Node.js and Playwright Chromium. Chromium is unpacked locally on first use.

## SAP Passport

The launcher first checks %USERPROFILE%\.rts-ai-tools\.passport for .env, then for a legacy credential.json. It can also use .env or credential.json from the older %USERPROFILE%\.AugmentedConsultant\.passport and %USERPROFILE%\.AugmentedConsultant\MCPs\.passport locations.

For a custom installation, write the absolute path of the private Passport environment file on one line in %USERPROFILE%\.rts-ai-tools\passport-env-path.txt. The .env file needs PFX_PATH (absolute or relative to that file) and PFX_PASSPHRASE. Keep the .env and PFX accessible only to your Windows account. Legacy credential.json is decrypted using the Windows account that originally saved it. Keep existing Windows certificate provisioning for SAP Notes until live attachment retrieval with the PFX alone has been verified.


## Distribution

The Windows GitHub Actions job builds and smoke-tests the plugin without SAP access. Successful main-branch runs publish the tested files to `codex-plugin-windows-x64`, under `./codex-plugin`. The marketplace points directly to that Git subdirectory. Application files come from the GitHub runner. Passport files and caches stay in the user's profile.
