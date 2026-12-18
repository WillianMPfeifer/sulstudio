# Estúdio Voz & Violão

Aplicação web local de prática musical para cantores e violonistas, construída com **Vite + React + TypeScript** e **100% Web Audio API nativa** (sem dependências externas de áudio e sem backend).

## Módulos Inclusos

1. **Monitor de Afinação Vocal & Violão:** Detecção de pitch em tempo real via algoritmo **YIN** (`65 Hz`–`1000 Hz`, `C2`–`B5`), RMS gate configurável, medidor colorido de cents (`±10c` verde, `±11–25c` amarelo, `>25c` vermelho) e gráfico rolante em Canvas dos últimos 8 segundos.
2. **Mapeador de Extensão Vocal & Sugestor de Tom:** Teste guiado de 12 segundos (`6s` grave + `6s` agudo), classificação vocal prática, sugestão de campos harmônicos confortáveis no violão e calculadora de **capotraste**.
3. **Metrônomo "Anti-Trava":** Agendado no relógio interno `audioContext.currentTime` (`50–180 BPM`), Tap Tempo, compassos `4/4`, `3/4` e `6/8`, e modo **Teste de Fogo** (3 compassos com som + 1 compasso mudo com pulso visual).
4. **Diapasão Digital & Treino de Ouvido:** Gerador suave de notas (`C3–B3` e `C4–G4`, onda triangular + filtro passa-baixa + ADSR) e mini-desafio de intervalos validado por clique ou cantando no microfone.

## Jeito rápido

Com o Node.js instalado, extraia o zip e:

- **Windows:** dê dois cliques em `iniciar.bat`.
- **Mac ou Linux:** no terminal, dentro da pasta, rode `sh iniciar.sh`.

Na primeira vez ele instala as dependências (precisa de internet, leva um minuto). Depois abre o app no navegador em `http://localhost:5173`.

## Requisitos

- **Node.js 18+** (recomendado 20 ou 22)

## Como Rodar

```bash
npm install
npm run dev
```

### Abrir no celular pela rede local (`--host`)

```bash
npm run dev:host
```

> **Nota sobre microfone no celular:** navegadores móveis exigem contexto seguro (**HTTPS**) para liberar `getUserMedia` fora de `localhost`. Em HTTP na rede local, o metrônomo e o diapasão funcionam normalmente; para usar o microfone pelo celular, sirva via túnel HTTPS local (ex.: Cloudflare Tunnel, ngrok ou certificado TLS local).

## Testes e Build

```bash
npm test
npm run build
```
