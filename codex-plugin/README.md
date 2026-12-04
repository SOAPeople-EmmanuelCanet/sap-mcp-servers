# SAP MCP Servers for Codex on Windows x64

Install **SAP MCP Servers** from the **rts-ai-tools** marketplace, then open a new local Codex chat. The plugin bundles API Hub, Road Map Explorer, SAP Notes, Node.js and Playwright Chromium. Chromium is unpacked locally on first use.

## SAP Passport

The launcher reuses the Passport created by AugmentedConsultant. It checks these files in order:

1. `%USERPROFILE%\.AugmentedConsultant\.passport\.env`
2. `%USERPROFILE%\.AugmentedConsultant\MCPs\.passport\.env`

If those files are absent, it also reads the older `credential.json` in either `.passport` directory using the Windows account that saved it. The launcher leaves the saved file in place. For a custom installation, write the absolute path of the private Passport environment file on one line in `%USERPROFILE%\.AugmentedConsultant\passport-env-path.txt`. If you have no existing configuration, prepare a SAP Passport with the Passport component of AugmentedConsultant or create a private `.env` in the first location. It needs `PFX_PATH` (absolute or relative to that file) and `PFX_PASSPHRASE`. Keep that file and the PFX accessible only to your Windows account. The launcher loads those two values at runtime. Keep existing Windows certificate provisioning for SAP Notes until live attachment retrieval with the PFX alone has been verified.

## Distribution

The Windows GitHub Actions job builds and smoke-tests the plugin without SAP access. Successful main-branch runs publish the tested files to `codex-plugin-windows-x64`, under `./codex-plugin`. The marketplace points directly to that Git subdirectory. Application files come from the GitHub runner. Passport files and caches stay in the user's profile.
