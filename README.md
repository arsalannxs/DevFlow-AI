# DevFlow AI — Mode-Conditioned Terminal & SQL Query Copilot

![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB?style=for-the-badge&logo=python&logoColor=white)
![PyTorch](https://img.shields.io/badge/PyTorch-2.x-EE4C2C?style=for-the-badge&logo=pytorch&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115%2B-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-3.4-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)

**DevFlow AI** is a real-time, full-stack developer copilot that brings inline predictive autocomplete and instant flag/clause documentation to both **CLI terminals (Git, Docker, Linux)** and **SQL query editors** inside a unified split-screen workspace.

Powered by a **Mode-Conditioned 2-Layer PyTorch LSTM**, DevFlow routes context dynamically using control tokens (`<MODE_CLI>`, `<MODE_SQL>`, and `<EOS>`), predicts upcoming flags or SQL clauses in under `15 ms`, renders VS Code-style ghost text (`Tab` to accept), and displays a live documentation explainer card for the predicted token.

---

## Key Features

* **Split-Screen Developer Workspace:** Side-by-side interactive Web Terminal (`bash/zsh`) and line-numbered SQL Query Editor with automatic context switching on focus.
* **Mode-Conditioned Sequence Modeling:** Uses a single shared 2-layer LSTM conditioned via prefix control tokens (`<MODE_CLI>` vs. `<MODE_SQL>`) to switch seamlessly between shell flag syntax and SQL grammar.
* **Inline Ghost-Text Autocomplete (`Tab` to Accept):** Multi-token greedy lookahead rendered directly inside both inputs using a dual-layer mirrored text overlay, with automatic pruning at `<EOS>`.
* **Live Flag & SQL Clause Explainer Card:** Automatically looks up metadata for the top predicted token (e.g., `-m`, `--amend`, `-d`, `LEFT JOIN`, `GROUP BY`) and displays its category, description, and usage example below the editors.
* **Simulated Command & Query Execution:** Run terminal presets (`git commit`, `docker run`, `git log`) or execute SQL queries (`Run Query`) to inspect simulated console logs and tabular query results.
* **Real-Time ML Telemetry Sidebar:** Displays per-keystroke inference latency (`ms`), active conditioning token, and Top-5 next-token softmax probability bars.

---

## System Architecture

```mermaid
flowchart LR
    A[Split-Screen UI: Terminal / SQL Editor] -->|Active Pane + Draft Text| B[FastAPI Inference Server]
    B --> C{Mode Router}
    C -->|Terminal Focused| D[Inject MODE_CLI]
    C -->|SQL Focused| E[Inject MODE_SQL]
    D --> F[2-Layer PyTorch LSTM]
    E --> F
    F -->|Top-5 Softmax + 3-Token Lookahead| G[Documentation Lookup Engine]
    G -->|Ghost Text + Doc Card + Telemetry JSON| A
```

### How It Works Under the Hood
1. **Control-Token Conditioning:** The vocabulary reserves indices `0–4` for `<PAD>`, `<UNK>`, `<MODE_CLI>`, `<MODE_SQL>`, and `<EOS>`. Prepending the active mode token at index `0` steers the LSTM hidden states ($h_t, c_t$) toward either CLI flags or SQL clauses.
2. **Prefix-Aware Candidate Filtering:** When the user is mid-token (e.g., typing `git commit --am`), the backend filters softmax candidates matching the partial prefix and completes the remainder inline.
3. **Greedy Lookahead with `<EOS>` Termination:** After selecting the highest-probability next token, the engine simulates up to 2 additional forward steps and halts immediately if `<EOS>` is reached.
4. **Contextual Metadata Resolution:** The top predicted token is matched against `token_docs` in `command_sql_corpus.json` to populate the live documentation card in the UI.

---

## Project Structure

```text
devflow-ai/
├── backend/
│   ├── data/
│   │   └── command_sql_corpus.json   # CLI/SQL training sequences & flag documentation metadata
│   ├── saved_models/                 # Generated automatically after running train.py
│   │   ├── devflow_lstm.pth          # Trained PyTorch LSTM model weights & config
│   │   └── vocab.json                # Token-to-index and index-to-token mappings
│   ├── main.py                       # FastAPI server, lookahead rollout & doc lookup endpoints
│   ├── requirements.txt              # Python dependencies
│   └── train.py                      # Sequence preprocessing & PyTorch LSTM training script
├── frontend/
│   ├── src/
│   │   ├── App.jsx                   # Split-screen Terminal/SQL UI, Ghost-Text & Telemetry
│   │   ├── index.css                 # Tailwind CSS directives
│   │   └── main.jsx                  # React entry point
│   ├── index.html
│   ├── package.json
│   ├── postcss.config.js
│   └── tailwind.config.js
├── .gitignore
└── README.md
```

---

## Getting Started

### Prerequisites
* **Python** 3.10 or higher
* **Node.js** 18+ and **npm**

### 1. Clone the Repository
```bash
git clone [https://github.com/arsalannxs/DevFlow-AI.git](https://github.com/arsalannxs/DevFlow-AI.git)
cd DevFlow-AI
```

### 2. Backend Setup & Model Training
Open a terminal and run:

```bash
cd backend
python -m venv venv

# Activate virtual environment:
# Windows (PowerShell):
.\venv\Scripts\Activate.ps1
# Mac / Linux:
source venv/bin/activate

# Install dependencies and train the LSTM model:
pip install -r requirements.txt
python train.py

# Start the FastAPI inference server:
uvicorn main:app --reload --port 8000
```
*The API will run at `http://127.0.0.1:8000` (Interactive Swagger docs available at `http://127.0.0.1:8000/docs`).*

### 3. Frontend Setup
Open a second terminal window and run:

```bash
cd frontend
npm install
npm run dev
```
*Open `http://localhost:5173` in your browser.*

---

## API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/predict` | Runs mode-conditioned LSTM inference, 3-token lookahead, and documentation lookup. |

**Sample `POST /api/predict` Request:**
```json
{
  "mode": "CLI",
  "text": "git commit -"
}
```

**Sample Response:**
```json
{
  "mode": "CLI",
  "mode_token": "<MODE_CLI>",
  "top_predictions": [
    { "token": "-m", "probability": 98.7 },
    { "token": "--amend", "probability": 0.6 }
  ],
  "ghost_text": "m 'fix authentication bug'",
  "doc_card": {
    "token": "-m",
    "category": "Git Flag",
    "title": "Commit Message Flag (-m)",
    "description": "Attaches an inline commit message directly in the terminal instead of opening Vim/Nano.",
    "example": "git commit -m 'feat: add login endpoint'"
  },
  "latency_ms": 9.84
}
```

---

## Future Improvements

* **Subword BPE Tokenization:** Support arbitrary file paths, branch names, and custom table identifiers without falling back to `<UNK>`.
* **Live Schema-Aware SQL Completion:** Parse database DDL (`CREATE TABLE`) schemas dynamically to suggest real column names after `SELECT` and `WHERE`.
* **Sandbox Execution:** Connect the Web Terminal to an isolated Docker container and the SQL Editor to an in-memory SQLite/DuckDB engine for real query execution.

---

## Author

**Arsalan** — [GitHub (@arsalannxs)](https://github.com/arsalannxs)
