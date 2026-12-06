# Contributing to CyphAI

Thanks for your interest in contributing to **CyphAI**! Contributions—bug fixes, new features, UI improvements, documentation, and issue reports—are always welcome.

## How to Contribute (Fork & Pull Request)

Direct pushes to `main` are disabled. All changes go through Pull Requests:

1. **Fork** this repository on GitHub.
2. **Clone** your fork locally:
   ```bash
   git clone https://github.com/<your-username>/cyphai.git
   cd cyphai
   ```
3. **Create a branch** for your change:
   ```bash
   git checkout -b fix/short-description
   ```
4. **Load and test the extension locally**:
   - Open `chrome://extensions` (or `edge://extensions`) and enable **Developer mode**.
   - Click **Load unpacked** and select the `cyphai` folder.
   - After editing files, click the **Reload** icon on the extension card.
   - You can use `demo/test-page.html` (enable *Allow access to file URLs* or serve it locally) to test page interaction and Scam Shield behavior.
5. **Commit and push** your branch to your fork:
   ```bash
   git add .
   git commit -m "Describe your change clearly"
   git push origin fix/short-description
   ```
6. **Open a Pull Request** against `marpau0755/cyphai` (`main`) and describe what your change does and how you tested it.

## Guidelines

- Keep changes focused and scoped to the issue or feature.
- Do not include API keys, personal tokens, or bundled binaries.
- Preserve existing privacy guarantees (zero tracking, zero telemetry, local-first execution).
- By contributing, you agree that your contributions will be licensed under the [MIT License](LICENSE).
