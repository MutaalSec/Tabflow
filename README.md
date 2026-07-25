# 🌌 TabFlow

<div align="center">

**Smart Tab & Bookmark Manager for the Modern Web**

[![Build Status](https://img.shields.io/badge/build-passing-brightgreen.svg)](#installation)
[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Framework](https://img.shields.io/badge/framework-TanStack%20Start-ff4154.svg)](https://tanstack.com/start)
[![Runtime](https://img.shields.io/badge/runtime-Bun-fbf0e9.svg?logo=bun)](https://bun.sh)

<p align="center">
  <a href="#features">Features</a> •
  <a href="#installation">Installation</a> •
  <a href="#architecture">Architecture</a> •
  <a href="#contributing">Contributing</a> •
  <a href="docs/api-reference.md">API Reference</a>
</p>

</div>

---

TabFlow is an intelligent, high-performance tab and bookmark manager built on React and TanStack Start. Designed as a lightning-fast, premium workspace, it helps developers and heavy-browsing users organize, search, and orchestrate their tabs and saved sessions in one central place.

---

## ✨ Features

* **⚡ Lightning-Fast Search**: Instant full-text fuzzy matching across bookmarks, categories, tags, and notes.
* **📂 Workspace Collections**: Group bookmarks into color-coded collections (Work, Development, Design, Learning, and more).
* **🗂️ Session Orchestrator**: Save your resources into tab sessions and launch them all concurrently with a single click.
* **🏷️ Smart Tags & Priorities**: Assign priority levels (`low`, `medium`, `high`) and custom tags to keep links organized.
* **💾 Async Web Storage**: Structured async interface on top of native browser `localStorage`.
* **🎨 Premium Aesthetics**: Modern responsive dashboard styled with vanilla CSS, designed for high readability and micro-animations.

---

## 🚀 Installation

Setting up a local development environment is straightforward using Bun.

### 📦 Prerequisites
Make sure you have [Bun](https://bun.sh) installed.

### 🛠️ Getting Started
```bash
# 1. Clone the repository
git clone https://github.com/your-username/tabflow.git
cd tabflow

# 2. Install dependencies
bun install

# 3. Start the dev server
bun run dev
```

Your app will be live at `http://localhost:3000`.

### 🏗️ Production Bundler
```bash
# Compile and build targets
bun run build

# Preview production build locally
bun run preview
```

---

## 🛠️ Configuration

TabFlow is configured via environment variables and Vite bundler settings.

| Config Variable | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `PORT` | `number` | `3000` | Local port the development/production server listens on. |
| `NODE_ENV` | `string` | `"development"` | Node environment state (`development` or `production`). |
| `server.entry` | `string` | `"server"` | Custom SSR entry point module name in `vite.config.ts`. |

---

## 🧬 Architecture

TabFlow is engineered to be lightweight, modular, and performant:

```mermaid
graph TD
    A[Client UI / React Dashboard] --> B[TanStack Router]
    B --> C[Client Hydration - client.tsx]
    A --> D[Storage Adapter API]
    D --> E[Web localStorage]
    A --> F[Batch URL Opener - window.open]
```

---

## 🤝 Contributing

We welcome contributions to TabFlow! Please review our [Contributing Guide](CONTRIBUTING.md) to learn how to open issues, format code, and submit Pull Requests.

---

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
