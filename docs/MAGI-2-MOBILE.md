# MAGI-2 Mobile

App web para celular (PWA, instalável na tela inicial) que gera vídeos com áudio usando o
[MAGI-2 Preview](https://github.com/SandAI-org/MAGI-2-preview), o modelo aberto da Sand.ai.

O MAGI-2 tem 114B parâmetros e exige 8 GPUs Hopper (H100/H200). Por isso ele **não roda no celular**:
o app é o "controle remoto", e o modelo roda num servidor com GPU.

```
Celular (PWA) ──► Next.js (/api/*) ──► server/magi_server.py ──► torchrun entry.py (8x H100)
```

## 1. Servidor com GPU

```bash
docker run --gpus all -it -v /path/to/ckpt:/workspace/ckpt -p 8000:8000 sandai/magi-2-preview:latest
# dentro do container, com o repositório MAGI-2-preview em /workspace/MAGI-2-preview:
pip install -r server/requirements.txt
MAGI2_REPO=/workspace/MAGI-2-preview MAGI_SERVER_TOKEN=um-segredo \
  uvicorn magi_server:app --host 0.0.0.0 --port 8000   # rodar a partir da pasta server/
```

Variáveis: `MAGI2_REPO`, `MAGI_SERVER_TOKEN`, `MAGI_NPROC` (padrão 8), `MAGI_SERVER_WORKDIR`.
Os jobs rodam um de cada vez numa fila em memória (reiniciar o servidor perde a fila).

## 2. App

```bash
cp .env.example .env.local   # preencha MAGI_API_URL e MAGI_API_TOKEN
npm install && npm run dev
```

Abra no celular, toque em "Compartilhar → Adicionar à Tela de Início" (iOS) ou "Instalar app" (Android).

Recursos: texto→vídeo, foto→vídeo (primeiro quadro), seed fixa ou aleatória, fila com posição,
galeria com histórico local, player e download do MP4 (10 s, 9:16, 1080p, com áudio).
