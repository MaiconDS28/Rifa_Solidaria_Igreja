# Rifa Solidária — Natal em Comunidade (Branch `melhorias-sorteio`)

Versão aprimorada da Rifa Solidária da Paróquia Nossa Senhora de Fátima com **tela de sorteio ao vivo usando apenas os números pagos**, painel administrativo melhorado e interface pública mais rápida no celular — mantendo a branch `main` (em produção) intacta.

## O que há de novo

### 1. Tela de Sorteio Oficial (`sorteio.html`)
- **Somente números pagos:** filtra automaticamente apenas participantes marcados como `Pago` e exibe de forma transparente quantos pendentes ficaram de fora.
- **Conecta na planilha atual em tempo real:** funciona diretamente com o Google Apps Script v7 que já está no ar (sem precisar reimplantar nada antes do sorteio!).
- **Plano B offline (Importar CSV):** caso falte internet no local do evento, basta baixar o arquivo `rifa-participantes.csv` pelo painel ADM e arrastar para a aba *Importar CSV (Offline)*.
- **Modo Ensaio / Demonstração:** permite testar o telão, o som e as animações antes da hora real sem misturar com o histórico oficial.
- **Sorteio justo e auditável:** usa `crypto.getRandomValues` (aleatoriedade criptográfica sem viés) e gera um código de auditoria com data e hora.
- **Modo Telão + Privacidade:** botão de tela cheia para projetor/TV e máscara automática de telefone (ex.: `(61) 9****-1607`), com opção de revelar apenas quando necessário.
- **Múltiplos prêmios e comprovante:** evita repetir número (e opcionalmente evita repetir ganhador), permite parabenizar no WhatsApp, copiar a ata formatada, baixar CSV ou imprimir/salvar em PDF.

### 2. Painel ADM aprimorado (`index.html`)
- Resumo financeiro em cards (Reservados, Pagos + R$, Pendentes + R$, Disponíveis e % pago).
- Busca instantânea por número, nome ou telefone, combinada com os filtros (`Todos`, `Pendentes`, `Pagos`).
- Mensagem correta caso a senha seja bloqueada por 15 minutos após 5 erros (`locked`).
- Atalho direto **"Abrir Tela de Sorteio"** (já leva sua sessão autenticada para `sorteio.html`).
- Botão rápido de WhatsApp para confirmar pagamento ou lembrar reserva pendente.

### 3. Página pública aprimorada (`index.html`)
- Filtros na grade (`Todos`, `Disponíveis`, `Meus`, `Reservados`), busca rápida **"Ir p/ nº"** e botão **"🎲 Surpresinha"** para escolher um número disponível na sorte.
- Diálogos nativos (`<dialog>`) sem recarregar a página ao fechar (mantendo a música e a posição da rolagem).

### 4. Apps Script v8 opcional (`apps-script/Codigo.gs`)
- 100% compatível com a versão atual em produção.
- Adiciona a aba **`Sorteios`** para gravar o resultado direto na planilha ao clicar em *"Salvar na planilha"*.
- Corrige o contador de tentativas do ADM para zerar ao acertar a senha.

> **Importante:** ao atualizar o Apps Script no Google, mantenha sua `SENHA_ADMIN` atual e implante como **Nova versão**.
