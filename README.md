# Intern-Record

Interactive knowledge graph and learning archive documenting my engineering internship journey — connecting **Workshops** (`Node.js`, `Vue 3`, `Golang`, `System Design`) and **Side Projects** (`Typing-fight`, `Timer`).

## Structure

```text
Intern-Record/
├── web/                  # Vue 3 + TypeScript interactive roadmap (Port 5003)
├── projects.json         # Tracks & external side-project links
└── ../intern-workshop/   # Separate repo storing all categorized workshops
    ├── 01-nodejs/
    │   ├── 01-js-fundamentals/
    │   └── 02-online-shop-api/
    ├── 02-vue/
    │   ├── 01-profile-card/
    │   ├── 02-grade-calculator/
    │   └── 03-online-shop-web/
    ├── 03-golang/
    └── 04-system/
```

## Localhost Port Map

| Port | Project | Path |
| :--- | :--- | :--- |
| `5003` | **Intern-Record Web** | `web/` |
| `5002` | Timer (Side Project) | `../Timer` |
| `5001` | Typing-fight (Side Project) | `../Typing-fight` *(WS `5101`)* |
| `3001` | Online Shop REST API | `../intern-workshop/01-nodejs/02-online-shop-api/` |
| `3002` | Profile Card UI | `../intern-workshop/02-vue/01-profile-card/` |
| `3003` | Grade Calculator | `../intern-workshop/02-vue/02-grade-calculator/` |
| `3004` | Online Shop Frontend | `../intern-workshop/02-vue/03-online-shop-web/` |

## Running the Graph Web App

```bash
cd web
npm install
npm run dev
```

Open `http://localhost:5003`.
