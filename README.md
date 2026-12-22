# QuadroBranco

Quadro branco interativo (PWA) com suporte **offline-first** e sincronização em nuvem. Permite organizar ideias, notas, checklists, desenhos, mídias e conexões visuais em múltiplos quadros agrupados por organizações.

🔗 **[Acessar o QuadroBranco no navegador](https://quadro-branco-three.vercel.app/)**

## Funcionalidades

- **Canvas infinito:** Zoom, movimentação livre (pan) e centralização rápida.
- **Organizações e Quadros:** Agrupe quadros em pastas/organizações, renomeie e mova quadros entre elas.
- **Tipos de cards:** Notas de texto (com cores), Checklists, Imagens (upload ou `Ctrl+V`), Vídeos e Áudios (upload ou gravação direta pelo microfone).
- **Desenho livre (Caneta):** Rabisque diretamente no quadro com escolha de cor, espessura e limpeza rápida.
- **Conexões visuais:** Ligue itens entre si com linhas personalizáveis (cor, texto e estilo tracejado).
- **Controle de itens:** Travar/destravar cards (cadeado), foco automático de camadas, seleção múltipla, transferência entre quadros, lixeira com restauração e desfazer (`Ctrl+Z`).
- **Busca rápida:** Encontre qualquer item no quadro com `Ctrl+K`.
- **Modo Escuro:** Alternância entre tema claro e escuro.
- **Offline-first + Nuvem:** Salva localmente no navegador (IndexedDB) e sincroniza automaticamente em tempo real com o Supabase (Banco + Storage + Realtime) direto na memória — sem recarregar a página e priorizando sempre a alteração mais recente.
- **Exportação e Backup:** Salve o quadro como imagem (**PNG**) ou exporte/importe backups em `.json`.
- **PWA:** Instalável no celular e no computador, com botão rápido de instalação no canto superior direito (e guia para iOS).

## Tecnologias

- **Frontend:** React, Vite, Tailwind CSS, Lucide Icons, `react-rnd`, `html-to-image`
- **Persistência Local:** IndexedDB
- **Backend / Auth / Storage:** Supabase (PostgreSQL + RLS + Storage + Realtime)
- **Hospedagem:** Vercel

## Próximos passos (Ideias)

- [ ] Duplicar card rapidamente (`Ctrl+D` ou botão no cabeçalho)
- [ ] Limpeza automática de mídias no Supabase Storage ao esvaziar a lixeira ou excluir quadros
- [ ] Card de Link para salvar referências e URLs clicáveis
- [ ] Minimapa no canto da tela para navegação em quadros grandes

## Como rodar localmente

1. Clone o repositório e instale as dependências:
   ```bash
   npm install
   ```

2. Crie um arquivo `.env` na raiz do projeto com suas chaves do Supabase:
   ```env
   VITE_SUPABASE_URL=sua_url_do_supabase
   VITE_SUPABASE_ANON_KEY=sua_chave_anon_do_supabase
   ```

3. Inicie o servidor de desenvolvimento:
   ```bash
   npm run dev
   ```