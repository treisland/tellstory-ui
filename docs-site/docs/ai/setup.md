# AI Assistant Setup

TellStory's AI assistant uses a Bring Your Own Key (BYOK) model — you provide API keys for your preferred AI providers.

## Supported Providers

| Provider | Models | Key Required |
|----------|--------|-------------|
| **Anthropic** | Claude (Sonnet, Opus, Haiku) | Anthropic API key |
| **OpenAI** | GPT-4, GPT-3.5 | OpenAI API key |
| **Google Gemini** | Gemini Pro, Flash | Google AI API key |
| **Ollama** | Any local model | None (runs locally) |
| **OpenRouter** | 100+ models | OpenRouter API key |

## Configuration

1. Open **Settings** (gear icon in the toolbar)
2. Navigate to the **AI** section
3. Select your provider
4. Enter your API key
5. Choose a model

!!! tip "Ollama (Free & Local)"
    [Ollama](https://ollama.com) runs AI models on your own machine — no API key or cloud costs. Install Ollama, pull a model (e.g., `ollama pull llama3`), and TellStory connects to it automatically.

    On the homelab deployment, use `https://ollama.lan` as the Ollama Base URL. Direct `http://192.168.x.x:11434` URLs can hit browser CORS or mixed-content restrictions when TellStory is opened over HTTPS.

## API Key Security

- Keys are stored in your browser's localStorage
- Keys are stored in browser-local settings. Export a local backup before clearing browser storage.
- Keys are **never** sent to TellStory's servers — they go directly to the AI provider's API
- You can clear keys at any time from Settings

## Choosing a Provider

| If you want... | Use |
|----------------|-----|
| Best quality | Anthropic (Claude) or OpenAI (GPT-4) |
| Free / local | Ollama |
| Most model options | OpenRouter |
| Google ecosystem | Gemini |
| Budget-friendly cloud | OpenRouter with smaller models |

## Verifying Setup

After configuring a provider, try a simple command in the AI panel:

1. Open the **AI Assistant** panel
2. Type a message or select a command
3. If you get a response, your setup is working

If you see an error, check:

- API key is correct and active
- You have credits/quota with the provider
- The selected model is available on your plan
