# Contributing to TabFlow

Thank you for your interest in contributing to TabFlow! We want to make contributing to this project as easy and transparent as possible, whether it's:

- Reporting a bug
- Discussing the current state of the code
- Submitting a fix
- Proposing new features

---

## Code of Conduct

By participating in this project, you agree to abide by our Code of Conduct:
* **Be respectful**: Treat others with respect and dignity.
* **Collaborate openly**: Welcome feedback and support community members.
* **Be constructive**: Provide reviews and comments aimed at improving the project.

---

## How to Contribute

### 1. Report Bugs & Request Features
Please check the existing GitHub Issues before opening a new one. When creating an issue, include:
* A clear, descriptive title.
* Steps to reproduce the issue (for bugs).
* Expected and actual behavior.
* Environment details (browser name, OS version).

### 2. Submit Pull Requests
We use a standard fork-and-pull model on GitHub:

1. **Fork the Repository**: Create a personal fork of the repository on GitHub.
2. **Clone Locally**: Clone your fork to your computer:
   ```bash
   git clone https://github.com/your-username/tabflow.git
   cd tabflow
   ```
3. **Create a Branch**: Create a descriptive feature branch:
   ```bash
   git checkout -b feature/your-awesome-feature
   ```
4. **Implement Changes**: Write clean, modular code. Make sure to preserve existing documentations and comments where appropriate.
5. **Code Style & Formatting**:
   * We use **Prettier** to enforce formatting rules. Run:
     ```bash
     bun run format
     ```
   * We use **ESLint** for code analysis. Ensure no errors exist:
     ```bash
     bun run lint
     ```
6. **Commit Changes**: Use clean, descriptive commit messages:
   ```bash
   git commit -m "feat: add category filter sorting options"
   ```
7. **Push & PR**: Push your branch to GitHub and open a Pull Request against our `main` branch.

---

## Development Guidelines

### Build Commands
- **Local Dev Server**: `bun run dev`
- **Build Production**: `bun run build`
- **Preview Release**: `bun run preview`

### Pull Request Checklist
Before requesting review, ensure:
* [ ] The codebase builds cleanly using `bun run build` without any compilation errors.
* [ ] Code conforms to Prettier rules and ESLint passes cleanly.
* [ ] Commits are structured logically.
* [ ] If modifying APIs, update the [API Reference](docs/api-reference.md) accordingly.
