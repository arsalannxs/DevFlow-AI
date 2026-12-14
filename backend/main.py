import json
import time
import torch
import torch.nn as nn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

app = FastAPI(title="DevFlow AI Copilot API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

EOS_IDX = 4


class DevFlowLSTM(nn.Module):
    def __init__(self, vocab_size: int, embed_dim: int = 64, hidden_dim: int = 128):
        super().__init__()
        self.embedding = nn.Embedding(vocab_size, embed_dim, padding_idx=0)
        self.lstm = nn.LSTM(embed_dim, hidden_dim, num_layers=2, batch_first=True, dropout=0.15)
        self.fc = nn.Linear(hidden_dim, vocab_size)

    def forward(self, x):
        embedded = self.embedding(x)
        lstm_out, _ = self.lstm(embedded)
        return self.fc(lstm_out[:, -1, :])


with open("saved_models/vocab.json", "r", encoding="utf-8") as f:
    vocab_data = json.load(f)
    word_to_idx = vocab_data["word_to_idx"]
    idx_to_word = {int(k): v for k, v in vocab_data["idx_to_word"].items()}

with open("data/command_sql_corpus.json", "r", encoding="utf-8") as f:
    TOKEN_DOCS = json.load(f)["token_docs"]

checkpoint = torch.load("saved_models/devflow_lstm.pth", map_location="cpu", weights_only=True)
MAX_SEQ_LEN = checkpoint["max_seq_len"]
model = DevFlowLSTM(vocab_size=checkpoint["vocab_size"])
model.load_state_dict(checkpoint["model_state"])
model.eval()


class PredictRequest(BaseModel):
    mode: str  # "CLI" or "SQL"
    text: str


def lookup_token_id(token: str) -> int:
    if token in word_to_idx:
        return word_to_idx[token]
    if token.upper() in word_to_idx:
        return word_to_idx[token.upper()]
    if token.lower() in word_to_idx:
        return word_to_idx[token.lower()]
    return 1  # <UNK>


def get_next_token_probs(token_ids: list[int]):
    context = token_ids[-MAX_SEQ_LEN:]
    padded = [0] * (MAX_SEQ_LEN - len(context)) + context
    x = torch.tensor([padded], dtype=torch.long)
    with torch.no_grad():
        logits = model(x)[0]
        logits[0:4] = -1e9  # Mask <PAD>, <UNK>, <MODE_CLI>, <MODE_SQL>
        probs = torch.softmax(logits, dim=-1)
    return probs


def resolve_doc(token: str, mode: str):
    if token in TOKEN_DOCS:
        return {"token": token, **TOKEN_DOCS[token]}
    if token.upper() in TOKEN_DOCS:
        return {"token": token.upper(), **TOKEN_DOCS[token.upper()]}
    return {
        "token": token,
        "category": "CLI Argument" if mode == "CLI" else "SQL Identifier",
        "title": f"Token: {token}",
        "description": (
            "Positional argument, branch name, or parameter passed to the CLI command."
            if mode == "CLI"
            else "Table column, alias, or literal expression in the SQL statement."
        ),
        "example": token
    }


@app.post("/api/predict")
def predict_next(req: PredictRequest):
    start_time = time.perf_counter()

    mode = req.mode.upper()
    mode_token = "<MODE_CLI>" if mode == "CLI" else "<MODE_SQL>"
    mode_id = word_to_idx[mode_token]

    raw_text = req.text
    ends_with_space = raw_text.endswith(" ") or raw_text.endswith("\n") or len(raw_text) == 0
    tokens = raw_text.strip().split() if raw_text.strip() else []

    partial_prefix = ""
    if not ends_with_space and tokens:
        partial_prefix = tokens[-1]
        context_tokens = tokens[:-1]
    else:
        context_tokens = tokens

    token_ids = [mode_id] + [lookup_token_id(t) for t in context_tokens]
    probs = get_next_token_probs(token_ids)

    # Filter real tokens (index >= 5)
    candidates = []
    for idx in range(5, len(idx_to_word)):
        word = idx_to_word[idx]
        if partial_prefix:
            if not word.lower().startswith(partial_prefix.lower()):
                continue
        candidates.append((word, float(probs[idx]) * 100))

    candidates.sort(key=lambda x: x[1], reverse=True)
    top_5 = [{"token": w, "probability": round(p, 1)} for w, p in candidates[:5]]

    # 3-token lookahead ghost text (stops cleanly at <EOS>)
    ghost_parts = []
    sim_ids = list(token_ids)
    top_idx = int(torch.argmax(probs).item())
    finished = (not partial_prefix) and (len(context_tokens) > 0) and (top_idx == EOS_IDX)

    active_doc = None
    if top_5 and not finished:
        first_tok = top_5[0]["token"]
        active_doc = resolve_doc(first_tok, mode)

        if partial_prefix:
            ghost_parts.append(first_tok[len(partial_prefix):])
        else:
            prefix_space = "" if ends_with_space else " "
            ghost_parts.append(prefix_space + first_tok)

        sim_ids.append(lookup_token_id(first_tok))

        for _ in range(2):
            next_probs = get_next_token_probs(sim_ids)
            next_idx = int(torch.argmax(next_probs).item())
            if next_idx == EOS_IDX:
                break
            next_tok = idx_to_word[next_idx]
            ghost_parts.append(" " + next_tok)
            sim_ids.append(next_idx)
    elif partial_prefix and partial_prefix in TOKEN_DOCS:
        active_doc = resolve_doc(partial_prefix, mode)

    latency_ms = round((time.perf_counter() - start_time) * 1000, 2)

    return {
        "mode": mode,
        "mode_token": mode_token,
        "top_predictions": top_5,
        "ghost_text": "".join(ghost_parts),
        "doc_card": active_doc,
        "latency_ms": latency_ms
    }